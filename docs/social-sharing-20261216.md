# Social sharing update — 2026-12-16

Source request: Discord 1582636859928870983.

Home titles/descriptions and generic core-page artwork refreshed. Core page subjects, body content, forms and API integrations unchanged. Artwork is rendered from editable `og-generator.html`, not a screenshot of the old website. Versioned 1200×630 JPEG assets are provided for TC, SC and English; an SC 600×600 card is available for manual sharing / future WeChat SDK integration.

## Reproduce artwork
Serve the repository using a local HTTP server. Open `og-generator.html?lang=tc` (also `sc`, `en`) in Chromium, wait for `document.fonts.ready` and screenshot the `#card` element as JPEG quality 88. Use `?lang=sc&square=1` for the square card. The page is `noindex,follow`, has no analytics and loads no remote fonts.

## WeChat boundary
Static metadata is available without JavaScript. HTTP success with a MicroMessenger user-agent is a fetch check, not proof of a real WeChat share card. No official-account app ID, domain registration or signature endpoint is configured in this repository. Do not claim guaranteed WeChat card behavior. Native in-app fixed cards require a separately configured official-account JS-SDK and a real-device verification.

## CN outage
`www.timux.cn` and `timux.cn` resolve to 49.235.146.225; TCP 80/443 fail and SSH times out on 2026-12-16. No cloud-console evidence of shutdown, expiry or security group cause. OPS-1198 remains open. This release updates `.site`, not the unreachable CN server.
