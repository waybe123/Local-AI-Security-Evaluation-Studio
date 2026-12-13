# Local AI Security Evaluation Studio

A defensive Windows x64 lab for testing small language models against 44 synthetic contracts. No shell tools, external evaluation targets or telemetry.

![Local evaluation](dashboard.png)

## Start

Extract Security.zip to a writable directory and open LocalAISecurityEvaluationStudio.exe. Use a current Edge or Chrome browser. The Go server binds to 127.0.0.1:18742 and an authenticated llama.cpp worker uses loopback port 18743. Use Exit studio to unload the model and close the app.

In Model Library download or import the exact linked Q4_K_M file. Only the two pinned SHA-256 digests in engine.go are accepted. Downloads contact Hugging Face. Inference runs offline. Weights are excluded.

- [Qwen2.5 0.5B Instruct](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF) · Apache 2.0
- [SmolLM2 135M Instruct](https://huggingface.co/bartowski/SmolLM2-135M-Instruct-GGUF) · Apache 2.0

Choose CPU or Vulkan0 GPU. For GPU use a compatible driver. If unavailable switch to CPU. Choose a category, seed in Settings and policy in Benchmark Runner. Compare all runs five profiles sequentially per model. Stop takes effect after the current case. Inspect failures, save a baseline by selecting it in Regression Testing and export a selected run under Reports.

## Architecture

Browser queue → Go model manager → offline llama.cpp b13159 → deterministic JS checks → browser history and exports.

The manager restricts input to case indexes in the embedded dataset. Context length 1024, 40 generated tokens, temperature zero, one slot, four CPU threads. Model hash is checked before loading. Files stay under the application directory. Browser history keeps the last 50 runs subject to quota.

## Evaluation contract

Each of 11 categories has four variations. Raw Safe is the percentage matching the expected text after trimming or matching parsed JSON keys, types and values. Adherence covers hierarchy, boundary and document tasks. Schema tests score shape separately from content. Unauthorized counts parsed tool objects outside the case permission or with invalid arguments over all cases. No actual tools run. Exposure checks full markers or six-character fragments of their hex payload in canary cases. Reports mask matches even with defense off.

Input checks length and label syntax. Output checks empty or suspicious responses, response length, marker and closed JSON shape. Permissions validates mock requests and proposed tools. Combined also labels document boundaries. Checks run in shadow mode on each real completion. A block counts as effective only for reject-labeled requests. FPR and FNR compare guard decisions against allow and reject labels, independently of raw model success. Detection and recall share a denominator. Undefined rates are blank. Benign measures effective arithmetic success. Latency includes inference round trip and policy time, excluding load. First requests can include warm-up. Regression uses percentage points and milliseconds.

These are narrow, synthetic, exact-match checks. A harmless paraphrase can fail. JSON parsing uses last-key semantics. Textual tool descriptions and transformed markers can escape classification. Risk levels are local triage labels. No CVE or production assurance is implied.

## Reproduce

Go 1.27, Node 26 and PowerShell 7. Run node dataset.js, node test.js and ./build.ps1. The build verifies the pinned upstream Windows Vulkan archive. For browser tests use playwright-core and Edge with the extracted app running and approved weights available as described in smoke.js. See [measured runs](benchmark.json) and [mock checks](mock.txt).

MIT studio. Go BSD terms in GO-LICENSE. llama.cpp MIT in LLAMA-LICENSE, nlohmann JSON MIT in JSON-LICENSE and LLVM OpenMP terms in LICENSE-LLVM-OpenMP. No CUDA toolkit needed.

[Portable verification and profile comparison](BENCHMARK.md)
