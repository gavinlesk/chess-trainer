// Chess Trainer for macOS
//
// A native AppKit app that hosts the trainer's interface (Resources/web) in a WKWebView,
// runs Stockfish as a native process when one is available, and adds Mac menus,
// keyboard shortcuts, PGN file opening and saved settings.

import AppKit
import WebKit

// MARK: - Serving the bundled interface from chesstrainer://app/

final class AppSchemeHandler: NSObject, WKURLSchemeHandler {
    static let scheme = "chesstrainer"
    private let root: URL

    init(root: URL) { self.root = root.standardizedFileURL }

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return }
        var path = url.path
        if path.isEmpty || path == "/" { path = "/index.html" }
        let file = root.appendingPathComponent(String(path.dropFirst())).standardizedFileURL
        guard file.path.hasPrefix(root.path + "/"), let data = try? Data(contentsOf: file) else {
            task.didFailWithError(URLError(.fileDoesNotExist))
            return
        }
        let types = ["html": "text/html", "js": "text/javascript", "css": "text/css", "svg": "image/svg+xml",
                     "png": "image/png", "json": "application/json", "wasm": "application/wasm"]
        let mime = types[file.pathExtension.lowercased()] ?? "application/octet-stream"
        let headers = ["Content-Type": mime + (mime.hasPrefix("text") ? "; charset=utf-8" : ""),
                       "Content-Length": String(data.count), "Cache-Control": "no-cache"]
        let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: headers)!
        task.didReceive(response)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

// MARK: - Native Stockfish over UCI

final class NativeEngine {
    let url: URL
    var onLines: (([String]) -> Void)?
    private var process: Process?
    private var input: FileHandle?
    private var pending = Data()

    init(url: URL) { self.url = url }

    /// Bundled copy first, then Homebrew on Apple silicon and Intel.
    static func find() -> URL? {
        var candidates: [URL] = []
        if let res = Bundle.main.resourceURL { candidates.append(res.appendingPathComponent("stockfish")) }
        candidates += ["/opt/homebrew/bin/stockfish", "/usr/local/bin/stockfish"].map { URL(fileURLWithPath: $0) }
        return candidates.first { FileManager.default.isExecutableFile(atPath: $0.path) }
    }

    func start() -> Bool {
        let p = Process()
        p.executableURL = url
        let inPipe = Pipe(), outPipe = Pipe()
        p.standardInput = inPipe
        p.standardOutput = outPipe
        p.standardError = FileHandle.nullDevice
        outPipe.fileHandleForReading.readabilityHandler = { [weak self] handle in
            let data = handle.availableData
            guard !data.isEmpty else { return }
            DispatchQueue.main.async { self?.consume(data) }
        }
        do { try p.run() } catch { return false }
        process = p
        input = inPipe.fileHandleForWriting
        return true
    }

    private func consume(_ data: Data) {
        pending.append(data)
        var lines: [String] = []
        while let nl = pending.firstIndex(of: 0x0A) {
            let line = pending[pending.startIndex..<nl]
            pending.removeSubrange(pending.startIndex...nl)
            if let s = String(data: line, encoding: .utf8) {
                lines.append(s.trimmingCharacters(in: .whitespacesAndNewlines))
            }
        }
        if !lines.isEmpty { onLines?(lines) }
    }

    func send(_ command: String) {
        guard let data = (command + "\n").data(using: .utf8) else { return }
        try? input?.write(contentsOf: data)
    }

    func stop() {
        send("quit")
        process?.terminate()
    }
}

// MARK: - Main window

final class MainWindow: NSObject, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate {
    let window: NSWindow
    let web: WKWebView
    private(set) var engine: NativeEngine?
    private var loaded = false
    private var queuedFiles: [URL] = []
    private let defaults = UserDefaults.standard

    override init() {
        let config = WKWebViewConfiguration()
        let root = Bundle.main.resourceURL!.appendingPathComponent("web")
        config.setURLSchemeHandler(AppSchemeHandler(root: root), forURLScheme: AppSchemeHandler.scheme)

        if let url = NativeEngine.find() {
            let e = NativeEngine(url: url)
            engine = e.start() ? e : nil
        }

        // Settings, endgame stats and the last mode live in UserDefaults
        let store = defaults.dictionary(forKey: "webStore") as? [String: String] ?? [:]
        let storeJSON = String(data: (try? JSONSerialization.data(withJSONObject: store)) ?? Data("{}".utf8), encoding: .utf8) ?? "{}"
        var boot = "window.__nativeApp = true; window.__nativeStore = \(storeJSON);"
        if engine != nil {
            let threads = max(1, ProcessInfo.processInfo.activeProcessorCount - 2)
            boot += " window.__nativeEngine = { name: 'Stockfish (native)', threads: \(threads) };"
        }
        let content = WKUserContentController()
        content.addUserScript(WKUserScript(source: boot, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        config.userContentController = content

        web = WKWebView(frame: .zero, configuration: config)
        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1320, height: 880),
                          styleMask: [.titled, .closable, .miniaturizable, .resizable],
                          backing: .buffered, defer: false)
        super.init()

        content.add(WeakHandler(self), name: "engine")
        content.add(WeakHandler(self), name: "store")
        engine?.onLines = { [weak self] lines in self?.deliver(lines) }

        window.title = "Chess Trainer"
        window.appearance = NSAppearance(named: .darkAqua)
        window.titlebarAppearsTransparent = true
        window.backgroundColor = NSColor(red: 0.149, green: 0.145, blue: 0.133, alpha: 1)
        window.minSize = NSSize(width: 960, height: 680)
        window.contentView = web
        window.tabbingMode = .disallowed
        if !window.setFrameUsingName("MainWindow") { window.center() }
        window.setFrameAutosaveName("MainWindow")

        web.navigationDelegate = self
        web.uiDelegate = self
        web.setValue(false, forKey: "drawsBackground")
        if #available(macOS 13.3, *) { web.isInspectable = true }
        web.load(URLRequest(url: URL(string: "\(AppSchemeHandler.scheme)://app/index.html")!))
    }

    // Engine output goes to the page in batches
    private func deliver(_ lines: [String]) {
        guard let data = try? JSONSerialization.data(withJSONObject: lines),
              let json = String(data: data, encoding: .utf8) else { return }
        web.evaluateJavaScript("window.__engineLines && window.__engineLines(\(json))")
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        switch message.name {
        case "engine":
            if let command = message.body as? String { engine?.send(command) }
        case "store":
            guard let body = message.body as? [String: Any], let key = body["k"] as? String else { return }
            var store = defaults.dictionary(forKey: "webStore") as? [String: String] ?? [:]
            store[key] = body["v"] as? String
            defaults.set(store, forKey: "webStore")
        default:
            break
        }
    }

    // Commands from the menus
    func run(_ js: String) { web.evaluateJavaScript("window.ChessTrainer && \(js)") }

    func loadPGN(_ text: String) {
        guard let data = try? JSONEncoder().encode(text), let json = String(data: data, encoding: .utf8) else { return }
        run("ChessTrainer.loadPGN(\(json))")
    }

    func open(file: URL) {
        guard loaded else { queuedFiles.append(file); return }
        if let text = (try? String(contentsOf: file, encoding: .utf8)) ?? (try? String(contentsOf: file, encoding: .isoLatin1)) {
            loadPGN(text)
        }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        loaded = true
        let files = queuedFiles
        queuedFiles = []
        files.forEach { open(file: $0) }
        if let path = ProcessInfo.processInfo.environment["CT_SNAPSHOT"] { snapshot(to: path) }
    }

    /// Development aid: CT_SNAPSHOT=/path/shot.png writes a picture of the window and a
    /// state summary next to it a few seconds after launch (CT_SNAPSHOT_JS runs first).
    private func snapshot(to path: String) {
        if let js = ProcessInfo.processInfo.environment["CT_SNAPSHOT_JS"] { web.evaluateJavaScript(js) }
        DispatchQueue.main.asyncAfter(deadline: .now() + 7) { [weak self] in
            guard let self else { return }
            self.web.takeSnapshot(with: nil) { image, _ in
                if let tiff = image?.tiffRepresentation, let rep = NSBitmapImageRep(data: tiff),
                   let png = rep.representation(using: .png, properties: [:]) {
                    try? png.write(to: URL(fileURLWithPath: path))
                }
            }
            let probe = "JSON.stringify({engine: document.getElementById('engineStatus').textContent, mode: location.hash, chat: document.getElementById('chatLog').innerText.slice(-400), store: Object.keys(window.__nativeStore || {})})"
            self.web.evaluateJavaScript(probe) { result, error in
                try? String(describing: result ?? error ?? "nil").write(toFile: path + ".txt", atomically: true, encoding: .utf8)
            }
        }
    }

    // Web links open in the default browser
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if let url = action.request.url, let scheme = url.scheme, ["http", "https", "mailto"].contains(scheme),
           action.targetFrame?.isMainFrame ?? true {
            NSWorkspace.shared.open(url)
            decisionHandler(.cancel)
            return
        }
        decisionHandler(.allow)
    }

    // <input type="file"> in the Game Review panel
    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = parameters.allowsMultipleSelection
        panel.canChooseDirectories = false
        panel.beginSheetModal(for: window) { result in completionHandler(result == .OK ? panel.urls : nil) }
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }
}

/// Avoids a retain cycle between WKUserContentController and the window controller.
final class WeakHandler: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(_ target: WKScriptMessageHandler) { self.target = target }
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        target?.userContentController(c, didReceive: m)
    }
}

// MARK: - App delegate and menus

final class AppDelegate: NSObject, NSApplicationDelegate {
    var main: MainWindow?
    private var pending: [URL] = []

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.appearance = NSAppearance(named: .darkAqua)
        let m = MainWindow()
        main = m
        NSApp.mainMenu = buildMenu()
        m.window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
        pending.forEach { m.open(file: $0) }
        pending = []
    }

    func application(_ application: NSApplication, open urls: [URL]) {
        guard let m = main else { pending += urls; return }
        urls.forEach { m.open(file: $0) }
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
    func applicationWillTerminate(_ notification: Notification) { main?.engine?.stop() }

    // Actions
    @objc func openPGN(_ sender: Any?) {
        guard let m = main else { return }
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = false
        panel.canChooseDirectories = false
        panel.message = "Choose a PGN file exported from chess.com"
        panel.beginSheetModal(for: m.window) { result in
            if result == .OK, let url = panel.url { m.open(file: url) }
        }
    }
    @objc func pastePGN(_ sender: Any?) {
        if let text = NSPasteboard.general.string(forType: .string) { main?.loadPGN(text) }
    }
    @objc func showSettings(_ sender: Any?) { main?.run("ChessTrainer.openSettings()") }
    @objc func flipBoard(_ sender: Any?) { main?.run("ChessTrainer.flip()") }
    @objc func switchMode(_ sender: NSMenuItem) {
        guard let mode = sender.representedObject as? String, mode.allSatisfy({ $0.isLetter || $0 == "-" }) else { return }
        main?.run("ChessTrainer.setMode('\(mode)')")
    }
    @objc func reloadUI(_ sender: Any?) { main?.web.reload() }
    @objc func showAbout(_ sender: Any?) {
        let engineName = main?.engine.map { "Native Stockfish: \($0.url.path)" } ?? "Engine: Stockfish 10 (web) — run `brew install stockfish` for the native engine"
        let credits = """
        Learn and practise openings and endgames, solve puzzles, play random scenarios and review games against a Stockfish bot.

        \(engineName)

        Uses Stockfish (GPLv3), chess.js (BSD-2-Clause) and the cburnett (GPLv2+) and staunty (CC BY-NC-SA 4.0) \
        piece designs from the lichess project. Wood, glass, marble and metal sets are \
        restyled cburnett pieces.
        """
        NSApp.orderFrontStandardAboutPanel(options: [
            .credits: NSAttributedString(string: credits, attributes: [.font: NSFont.systemFont(ofSize: 11), .foregroundColor: NSColor.labelColor]),
            .applicationName: "Chess Trainer"
        ])
    }

    fileprivate func item(_ title: String, _ action: Selector?, _ key: String = "", _ mods: NSEvent.ModifierFlags = .command, target: AnyObject? = nil) -> NSMenuItem {
        let i = NSMenuItem(title: title, action: action, keyEquivalent: key)
        i.keyEquivalentModifierMask = mods
        i.target = target
        return i
    }

    private func buildMenu() -> NSMenu {
        let bar = NSMenu()
        func add(_ title: String, _ items: [NSMenuItem]) -> NSMenu {
            let top = NSMenuItem()
            let menu = NSMenu(title: title)
            items.forEach { menu.addItem($0) }
            top.submenu = menu
            bar.addItem(top)
            return menu
        }

        _ = add("Chess Trainer", [
            item("About Chess Trainer", #selector(showAbout(_:)), target: self),
            .separator(),
            item("Settings…", #selector(showSettings(_:)), ",", target: self),
            .separator(),
            item("Hide Chess Trainer", #selector(NSApplication.hide(_:)), "h"),
            item("Hide Others", #selector(NSApplication.hideOtherApplications(_:)), "h", [.command, .option]),
            item("Show All", #selector(NSApplication.unhideAllApplications(_:))),
            .separator(),
            item("Quit Chess Trainer", #selector(NSApplication.terminate(_:)), "q")
        ])
        _ = add("File", [
            item("Open PGN…", #selector(openPGN(_:)), "o", target: self),
            item("Load PGN from Clipboard", #selector(pastePGN(_:)), "v", [.command, .shift], target: self),
            .separator(),
            item("Close Window", #selector(NSWindow.performClose(_:)), "w")
        ])
        _ = add("Edit", [
            item("Undo", Selector(("undo:")), "z"),
            item("Redo", Selector(("redo:")), "z", [.command, .shift]),
            .separator(),
            item("Cut", #selector(NSText.cut(_:)), "x"),
            item("Copy", #selector(NSText.copy(_:)), "c"),
            item("Paste", #selector(NSText.paste(_:)), "v"),
            item("Select All", #selector(NSText.selectAll(_:)), "a")
        ])
        func mode(_ title: String, _ id: String, _ key: String) -> NSMenuItem {
            let i = item(title, #selector(switchMode(_:)), key, target: self)
            i.representedObject = id
            i.indentationLevel = 1
            return i
        }
        func header(_ title: String) -> NSMenuItem {
            let i = NSMenuItem(title: title, action: nil, keyEquivalent: "")
            i.isEnabled = false
            return i
        }
        _ = add("Mode", [
            header("Learn"),
            mode("Openings", "learn-openings", "1"),
            mode("Endgames", "learn-endgames", "2"),
            .separator(),
            header("Practice"),
            mode("Openings", "openings", "3"),
            mode("Endgames", "endgames", "4"),
            mode("Random Game", "random", "5"),
            mode("Puzzles", "puzzles", "6"),
            .separator(),
            item("Game Review", #selector(switchMode(_:)), "7", target: self).with { $0.representedObject = "review" }
        ])
        _ = add("View", [
            item("Flip Board", #selector(flipBoard(_:)), "f", [.command, .option], target: self),
            item("Reload Interface", #selector(reloadUI(_:)), "r", [.command, .shift], target: self),
            .separator(),
            item("Enter Full Screen", #selector(NSWindow.toggleFullScreen(_:)), "f", [.command, .control])
        ])
        let windowMenu = add("Window", [
            item("Minimize", #selector(NSWindow.performMiniaturize(_:)), "m"),
            item("Zoom", #selector(NSWindow.performZoom(_:)))
        ])
        NSApp.windowsMenu = windowMenu
        return bar
    }
}

extension NSMenuItem {
    func with(_ f: (NSMenuItem) -> Void) -> NSMenuItem { f(self); return self }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(.regular)
app.run()
