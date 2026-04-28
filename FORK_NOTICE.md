# Fork Notice

This project is a fork of [King](https://github.com/KenKaiii/king) by Ken Kai.

## Original Project

- **Name:** King
- **Author:** Ken Kai (https://youtube.com/@kenkaidoesai)
- **Repository:** https://github.com/KenKaiii/king
- **License:** AGPL-3.0-or-later

## Modifications

This fork includes the following modifications from the original:

1. **Security hardening:**
   - Added Zod schema validation on all IPC handlers
   - Added per-channel IPC rate limiting
   - Added file size limits and MIME type validation on uploads/downloads
   - Improved SafeStorage fallback encryption (AES-256-GCM instead of base64)
   - Added Agent API rate limiting and token rotation on restart

2. **White-label system:**
   - Brand configuration system (`brand.config.ts`)
   - Configurable design tokens, app name, and metadata
   - Auto-update channel configuration
   - Prompt library externalization support

## License Compliance

This fork is distributed under the same **AGPL-3.0-or-later** license as the
original. Per AGPL-3.0 Section 5:

- The original `LICENSE` and `NOTICE` files are preserved
- All modifications are clearly documented in this file
- Source code for this fork is available at: [YOUR_REPO_URL_HERE]

If you distribute this software (modified or unmodified), you must:

1. Keep the original `LICENSE`, `NOTICE`, and this `FORK_NOTICE.md`
2. Make your source code available under AGPL-3.0
3. Document any additional modifications you make

## Contact

- **Original author:** Ken Kai — https://github.com/KenKaiii
- **Fork maintainer:** [YOUR_NAME_HERE]
