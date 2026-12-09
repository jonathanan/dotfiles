# editor-links

From [stefanoginella/herdr-powertools](https://github.com/stefanoginella/herdr-powertools),
`packages/file-editor/mods/editor-links/`, commit `25cb4bc7103e0bf929b3a4ce1039a84954729401`.
Licensed under the Apache License 2.0 (see `LICENSE`).

Changed here: `link.js` resolves `~` and `~/...` paths in a remote terminal against that
machine's `$HOME`, so they open in the editor there.

Needs the `file-editor` mod from the same package.
