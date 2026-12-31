# Changelog

All notable changes to Jiragami are listed here, grouped by release series. New releases are added at the top
automatically.

## [1.2.6](https://github.com/fluxuator/Jiragami/compare/1.2.5...1.2.6) (2026-12-31)

### Bug Fixes

* **settings:** drop non-string stored domain entries without throwing ([#35](https://github.com/fluxuator/Jiragami/issues/35)) ([24726b5](https://github.com/fluxuator/Jiragami/commit/24726b5209cda9139f69a9afac7ac34e93cd729cb305dd5745a1aa0a7d56dce1))

## [1.2.5](https://github.com/fluxuator/Jiragami/compare/1.2.4...1.2.5) (2026-12-31)

### Maintenance

* Bundled runtime dependency re2js updated from 2.11.0 to 2.13.0. The extension code is unchanged.
* Development tooling only, not in the extension: `@fluxuator/eslint-config` 6.0.4 (with `@stylistic/eslint-plugin` 6.1.1 and `@eslint-react/eslint-plugin` 5.30.10). The release-age exemption now covers all `@fluxuator/*` packages.

## [1.2.4](https://github.com/fluxuator/Jiragami/compare/1.2.3...1.2.4) (2026-12-31)

### Bug Fixes

* **deps:** patch minimatch advisories and pin sass to 1.99.0 ([#28](https://github.com/fluxuator/Jiragami/issues/28)) ([b342524](https://github.com/fluxuator/Jiragami/commit/b3425243f0f6832c695466b29fbe67fd45a18af9e687cf1438d92f5a9c373a67))

## [1.2.3](https://github.com/fluxuator/Jiragami/compare/1.2.2...1.2.3) (2026-12-28)

### Bug Fixes

* explain in the popup why Jiragami does nothing on a page without Jira ([#26](https://github.com/fluxuator/Jiragami/issues/26)) ([10a89ca](https://github.com/fluxuator/Jiragami/commit/10a89cae04cbd920ec931187e0fd9a930565fb6d043113d84a93782279e6dd02))

## [1.2.2](https://github.com/fluxuator/Jiragami/compare/1.2.1...1.2.2) (2026-12-28)

### Bug Fixes

* name the exported file jiragami-settings.json and call the buttons settings ([#27](https://github.com/fluxuator/Jiragami/issues/27)) ([e446bb6](https://github.com/fluxuator/Jiragami/commit/e446bb6f91ec3fff5016e48486d69fa20335d1d756ad5ed2c902b987798422ca))

## [1.2.1](https://github.com/fluxuator/Jiragami/compare/1.2.0...1.2.1) (2026-12-28)

### Bug Fixes

* stand down and warn when a second copy of Jiragami runs on the page ([#25](https://github.com/fluxuator/Jiragami/issues/25)) ([2c5a5ff](https://github.com/fluxuator/Jiragami/commit/2c5a5ff7a1c5f045acfc9d531c5210ff3bef3aca7e2d26666ed6068e6636541f))

## [1.2.0](https://github.com/fluxuator/Jiragami/compare/1.1.0...1.2.0) (2026-12-27)

### Features

* remove status changes and add a new badge color palette ([#12](https://github.com/fluxuator/Jiragami/issues/12)) ([010467c](https://github.com/fluxuator/Jiragami/commit/010467c8929bf549f88b413f0e4378b36df20c175ec01131c2d9d8f2d961cd25))

## [1.1.0](https://github.com/fluxuator/Jiragami/compare/1.0.0...1.1.0) (2026-12-27)

### Features

* move all subtasks to the column of the parent ([#10](https://github.com/fluxuator/Jiragami/issues/10)) ([bec90f4](https://github.com/fluxuator/Jiragami/commit/bec90f46a051ef3dfbdde38d6c22de1a7bff5d06b69e6734713ed4e375463ceb))

## 1.0.0 (2026-12-27)

### Features

* add gathering, the subtask popover and title tags ([f698473](https://github.com/fluxuator/Jiragami/commit/f698473182efce60989dbd8cc2c8d3c4327416a152bb85b75bd154febbf7d599))
* add rule files, the site popup and compact prefix tables ([af8942f](https://github.com/fluxuator/Jiragami/commit/af8942f9faed9c1c442af6648b01f8a8b22a745a2e167505155e15f3fe85c270))
* add the Jiragami extension skeleton and icon ([7e4a512](https://github.com/fluxuator/Jiragami/commit/7e4a512e5cf85a7b0c4cf5028e663863e7b8b46aa23e264b97f6cfcc5bc07dfb))
* polish the settings page and badges, move to Plugwright 1.3.0 ([#1](https://github.com/fluxuator/Jiragami/issues/1)) ([fee9f8a](https://github.com/fluxuator/Jiragami/commit/fee9f8ac82d6db947c096968e32f88007922d8d6f80228fb57e202beae52d244))
* show subtasks under their parent on the Kanban board ([7db79a6](https://github.com/fluxuator/Jiragami/commit/7db79a6b75d0662465d4bc686ad1ffdaec72798d17f65e50f5b9b5b5982ccf13))

### Bug Fixes

* keep the compact badge divider between two segments ([#6](https://github.com/fluxuator/Jiragami/issues/6)) ([4ef9a9d](https://github.com/fluxuator/Jiragami/commit/4ef9a9da03a6a4652958ae2aa2539d895c57ff03e218be50438358f337b87661))
* keep the compact badge visible on a highlighted card ([#8](https://github.com/fluxuator/Jiragami/issues/8)) ([d5d8cd2](https://github.com/fluxuator/Jiragami/commit/d5d8cd2a5efe703a535cc00e3a1bb7b8fd5a86686755b77d2d0a3ab71b9de276))
* make the site switch the primary text of the popup ([#5](https://github.com/fluxuator/Jiragami/issues/5)) ([76a6654](https://github.com/fluxuator/Jiragami/commit/76a6654109986fa0788b35ab280d6731c156e7bbf2edd861bbeeba269ad867df))
