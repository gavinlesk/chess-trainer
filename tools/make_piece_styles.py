"""Generate textured piece sets (wood, glass, marble, metal) from the cburnett shapes.

The cburnett pieces (by Colin M.L. Burnett, GPLv2+) use plain fills: white bodies are
#fff and black bodies #000 (or the default fill), outlines #000 and black-piece details
#ececec. Each style swaps those for gradients, outline colours and an optional texture
filter, so the shapes stay identical and only the material changes.

Usage: python3 tools/make_piece_styles.py prototype/pieces
"""
import os
import re
import sys

STYLES = {
    'wood': {
        'w': dict(stops=['#f6dcab', '#e2b676', '#c48d4c'], outline='#4a2a10', detail='#4a2a10', tex='grain'),
        'b': dict(stops=['#86512a', '#5a3216', '#341a08'], outline='#170a02', detail='#e9c99a', tex='grain'),
    },
    'glass': {
        'w': dict(stops=['#ffffff', '#dff1fb', '#a9d3ec'], opacity=0.78, outline='#4f86ad', detail='#4f86ad', tex='gloss'),
        'b': dict(stops=['#4d6f8f', '#1f3850', '#0b1723'], opacity=0.82, outline='#0a1724', detail='#a8dcff', tex='gloss'),
    },
    'marble': {
        'w': dict(stops=['#ffffff', '#ececec', '#cfcfd2'], outline='#4b4b50', detail='#4b4b50', tex='veins'),
        'b': dict(stops=['#55555c', '#2c2c31', '#121214'], outline='#000000', detail='#d8d8dc', tex='veins'),
    },
    'metal': {
        'w': dict(stops=['#fbfbfc', '#b9bec6', '#eef0f3', '#8a9099'], outline='#30343a', detail='#30343a', tex=None),
        'b': dict(stops=['#7b5a1c', '#e2b54a', '#a87a22', '#4e3509'], outline='#1d1405', detail='#fff1c2', tex=None),
    },
}

FILTERS = {
    # long dark streaks clipped to the piece
    'grain': '<filter id="tx" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.05 0.9" numOctaves="2" seed="5" result="n"/>'
             '<feColorMatrix in="n" values="0 0 0 0 0.22  0 0 0 0 0.11  0 0 0 0 0.03  0 0 0 2.2 -0.95" result="s"/>'
             '<feComposite in="s" in2="SourceAlpha" operator="in" result="c"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="c"/></feMerge></filter>',
    # thin grey veins
    'veins': '<filter id="tx" x="0" y="0" width="100%" height="100%"><feTurbulence type="turbulence" baseFrequency="0.075" numOctaves="3" seed="11" result="n"/>'
             '<feColorMatrix in="n" values="0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.55  0 0 0 -6 0.9" result="s"/>'
             '<feComposite in="s" in2="SourceAlpha" operator="in" result="c"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="c"/></feMerge></filter>',
    # a soft highlight across the top half
    'gloss': None,
}


def gradient(stops, opacity):
    n = len(stops)
    op = f' stop-opacity="{opacity}"' if opacity else ''
    st = ''.join(f'<stop offset="{i / (n - 1):.2f}" stop-color="{c}"{op}/>' for i, c in enumerate(stops))
    return f'<linearGradient id="bd" x1="0" y1="0" x2="0.35" y2="1">{st}</linearGradient>'


def restyle(svg, color, st):
    body = 'url(#bd)'
    if color == 'w':
        svg = svg.replace('fill="#fff"', f'fill="{body}"').replace('fill="#000"', f'fill="{st["outline"]}"')
    else:
        svg = svg.replace('fill="#000"', f'fill="{body}"')
        svg = svg.replace('fill="#ececec"', f'fill="{st["detail"]}"').replace('stroke="#ececec"', f'stroke="{st["detail"]}"')
    svg = svg.replace('stroke="#000"', f'stroke="{st["outline"]}"')
    head, rest = re.match(r'(<svg[^>]*>)(.*)</svg>', svg, re.S).groups()
    # black bodies often rely on the default fill, so set it on the root
    root_fill = body if color == 'b' else st['outline']
    head = head.replace('<svg ', f'<svg fill="{root_fill}" ', 1)
    defs = gradient(st['stops'], st.get('opacity'))
    tex = st.get('tex')
    extra = ''
    if tex == 'gloss':
        defs += '<linearGradient id="gl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".45" stop-color="#fff" stop-opacity=".08"/><stop offset=".46" stop-color="#fff" stop-opacity="0"/></linearGradient>'
        defs += f'<mask id="mk">{mask_of(rest)}</mask>'
        extra = '<rect width="100%" height="100%" fill="url(#gl)" mask="url(#mk)"/>'
        body_g = f'<g>{rest}</g>'
    elif tex:
        defs += FILTERS[tex]
        body_g = f'<g filter="url(#tx)">{rest}</g>'
    else:
        body_g = f'<g>{rest}</g>'
    return f'{head}<defs>{defs}</defs>{body_g}{extra}</svg>'


def mask_of(rest):
    # the piece silhouette in white, used to keep the gloss inside the piece
    m = re.sub(r'(fill|stroke)="[^"]*"', '', rest)
    return f'<g fill="#fff" stroke="#fff">{m}</g>'


def main(pieces_dir):
    src = os.path.join(pieces_dir, 'cburnett')
    for style, colors in STYLES.items():
        out = os.path.join(pieces_dir, style)
        os.makedirs(out, exist_ok=True)
        for name in sorted(os.listdir(src)):
            if not name.endswith('.svg'):
                continue
            svg = open(os.path.join(src, name)).read()
            open(os.path.join(out, name), 'w').write(restyle(svg, name[0], colors[name[0]]))
    print('wrote', ', '.join(STYLES))


if __name__ == '__main__':
    main(sys.argv[1])
