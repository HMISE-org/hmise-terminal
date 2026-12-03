# hmise terminal

## Install (Windows / Mac / Linux)
1. Install Node.js (https://nodejs.org) and Git (https://git-scm.com) - Git is only needed for `hmise -install`.
2. Open a terminal in this folder and run:

       npm install -g .

3. Open a NEW terminal and run `hmise -help`.

## Change what `dev` says
    hmise dev set Made by Xander
    hmise dev reset
(or edit `devText` in ~/.hmise/config.json)

## Change what `notify` says
    hmise notify -title My Title
    hmise notify -text My message
    hmise notify            (sends your saved title + text)
    hmise notify JJA Hi!    (one-off, not saved)

## Edit the text directly from a file
Run `hmise config` (or open the file yourself). Settings live in:

- Windows: `C:\Users\<you>\.hmise\config.json`
- Mac/Linux: `~/.hmise/config.json`

```json
{
  "devText": "hmise was made by HMISE.",
  "notifyTitle": "hmise",
  "notifyText": "This is a test notification from hmise.",
  "updateRepo": "HMISE-org/hmise-terminal"
}
```

## Updates / 404
`hmise -update` reads `package.json` from the root of the GitHub repo (branch `main` or `master`).
The repo must be public and have these files uploaded in its root.

## Uninstall
    hmise uninstall
or manually: `npm uninstall -g hmise-terminal` (and delete the `.hmise` folder if you want to remove settings).
