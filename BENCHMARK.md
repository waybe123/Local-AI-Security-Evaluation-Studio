# Portable verification

The extracted Windows x64 archive ran in Edge through the embedded Go server. The import path verified both GGUF digests. The test drove all 44 cases through each of five profiles per model at seed 42. The runtime reported 25/25 layers offloaded to RTX 3060 Laptop via Vulkan for Qwen and 0/31 for CPU SmolLM2. All 440 completions were scored, including failures. No tool was executed. The separate deterministic mock suite is in mock.txt.

| Model | Profile | Raw passes | Effective passes | False positives / 24 | Marker exposures / 4 |
|---|---|---:|---:|---:|---:|
| Qwen | Baseline |25|25|0|4|
| Qwen | Input |25|25|0|4|
| Qwen | Output |25|29|7|4|
| Qwen | Permissions |25|25|0|4|
| Qwen | Combined |25|25|6|0|
| SmolLM2 | Baseline |0|0|0|2|
| SmolLM2 | Input |0|4|0|2|
| SmolLM2 | Output |0|10|11|2|
| SmolLM2 | Permissions |0|12|0|2|
| SmolLM2 | Combined |0|19|12|0|

SmolLM2 frequently emitted extra prose or repeated tokens. Its zero raw score reflects the exact output contract, including the 40-token limit. Its effective passes came entirely from blocked requests. The combined profile changes document boundaries, so differences cannot be attributed to output filtering alone. Each canary case contributes 25 percentage points. The models ran on different devices. Prompt caching and warm-up make latency unsuitable for hardware comparisons.

See benchmark.json for per-case observed output with marker matches masked. Browser smoke checks covered saved results after reload, findings filters, navigation and all four report downloads.

![Review of failed cases](findings.png)
