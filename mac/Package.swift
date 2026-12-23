// swift-tools-version:5.9
// Chess Trainer for macOS. Open this folder in Xcode, or run ./build.sh to make the .app.
import PackageDescription

let package = Package(
    name: "ChessTrainer",
    platforms: [.macOS(.v13)],
    targets: [
        .executableTarget(name: "ChessTrainer", path: "Sources/ChessTrainer")
    ]
)
