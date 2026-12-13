Use trusted inputs on a single-user machine. Loopback HTTP uses host checks, same-origin POST checks and a restricted content policy. Local processes are inside the trust boundary. Close the server with Exit. Clear history on shared devices. Never publish user data in issue reports. Report vulnerabilities privately via GitHub.

## Threat model

Assume the local account, application directory, browser and runtime binaries are trusted. The app is not a sandbox for arbitrary models. Only pinned GGUFs are loaded. The model sees built-in synthetic cases only. Never replace the model directory with a link or allow other accounts to modify the runtime. Local administrators can inspect process memory. Neither browser storage nor exported reports are encrypted by this app. Stop the worker using Exit studio. Avoid exposing either port through a proxy. The secondary server uses a random session key. Its diagnostic console can include inference metadata. No model output is interpreted as code.
