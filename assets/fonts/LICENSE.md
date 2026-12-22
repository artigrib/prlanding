# Fonts

- **Inter Tight** — Copyright 2022 The Inter Project Authors (https://github.com/rsms/inter). SIL Open Font License 1.1.
- **Geist Mono** — Copyright 2024 The Geist Project Authors (https://github.com/vercel/geist-font). SIL Open Font License 1.1.

Licence text: https://openfontlicense.org/open-font-license-official-text/

The `.woff2` files are the latin and latin-ext subsets served by Google Fonts (css2 API), stored here so pages make no
request to Google. `fonts.css` declares them; every page links it (tools/build.mjs checks that no page outside `sim/`
loads Google Fonts again).
