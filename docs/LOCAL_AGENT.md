# Local iR Agent: setup and reviewed learning

For an RTX 3070 (normally 8 GB VRAM), i7 and 32 GB RAM, start with **irrelevant-agent:8b**, based on Qwen3 8B Q4_K_M. The base download is about 5.2 GB. **irrelevant-agent:fast** uses Qwen3 4B Instruct Q4_K_M, about 2.5 GB, for lower memory use. Both use an 8K context and a 512-token output limit. These are practical starting points, not a claim that one model is universally best. Actual GPU placement, latency, tool accuracy and audit quality require evaluation on the PC.

## Windows setup

1. Update the Windows application. Open it in **Use bundled app with Supabase** mode, using the same backend/account as your chosen CRM. Opening the hosted site inside a desktop window does not enable its PC runtime.
2. Install/update [Ollama for Windows](https://ollama.com/download/windows), keep it running and reopen PowerShell. No cloud sign-in or API key is needed. Keep at least 12 GB free disk for the balanced base/runtime/download workspace.
3. In **iR Agent → Settings → Model → Local Ollama**, choose **Download local iR Agent setup**. Alternatively download `iR-Agent-local-setup.zip` from the matching GitHub release. Extract the ZIP. In Explorer, open the extracted folder, type `powershell` into the address bar and press Enter.
4. Paste this command alone; do not paste a `PS ...>` prompt:

   ```powershell
   powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Setup-iR-Agent.ps1
   ```

   For the smaller alternative:

   ```powershell
   powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Setup-iR-Agent.ps1 -Profile fast
   ```

   Execution policy changes only for that invocation. Setup downloads the selected base explicitly, checks its manifest digest, verifies local chat/tool capabilities, creates the profile and runs a short non-private connectivity prompt. Existing model blobs are reused. A changed upstream manifest stops setup for review rather than silently replacing the reviewed base. It does not download both bases, sign in, buy services, change CRM data or train weights.

5. In Agent settings, click **Check installed local models**, choose **irrelevant-agent:8b** or **irrelevant-agent:fast**, click **Warm selected model**, then **Save agent settings**. Start a new conversation to avoid old guide-mode history. Save the reviewed **Company direction** and **Operating principles** starters in Memory.
6. While a response is running, execute:

   ```powershell
   ollama ps
   ```

   Prefer **100% GPU**. Close games, Studio rendering and other GPU-heavy programs if the model spills onto CPU; try Fast if necessary. Update the NVIDIA driver when Ollama cannot use the card. System RAM does not replace GPU VRAM at the same speed.

The warm button loads installed weights with an empty native generation request and a ten-minute keep-alive; it does not research, send a prompt, install weights or train. A warm-up check is not a quality test. After idle unloading, warm again if needed.

## What the application connects

Local inference uses the fixed loopback endpoint `http://127.0.0.1:11434`; arbitrary endpoints, redirects, cloud-tagged models and aliases with remote routing are rejected. It requires model chat and tool capabilities. Qwen3 thinking is disabled through Ollama's OpenAI-compatible `reasoning_effort: none` control. There is no automatic retry or paid fallback.

The local request uses up to six completed history messages, 6,000 history characters, company guidance, at most four selected owner notes and bounded live CRM context. A 24 KiB UTF-8 prompt budget rejects oversized requests before inference. This is a conservative byte budget, not an exact token count for all languages. Start a new conversation or shorten selected notes if it is exceeded. Tool responses are bounded. Inference has a 75-second deadline, below the existing 90-second database concurrency lease, with at most three SDK steps/tool calls and 512 output tokens per step. Other providers retain their existing 45-second deadline.

The agent can help interpret recorded evidence, structure three-point Digital Presence / Social Presence / Customer Growth reviews, draft email copy, prioritize research and answer scoped CRM questions. Existing tools read bounded records or propose existing workflows; the user clicks a proposal to execute it. It cannot run arbitrary SQL, inspect other organizations, browse arbitrary sites, invent verified findings or budgets, approve its own work, send email, schedule invitations or change billing through chat. Existing workflow approval, suppression and sending limits still apply.

Standalone `ollama run irrelevant-agent:8b` knows the packaged guidance but has no connection to the CRM, web research or Gmail. Your hosted phone app cannot reach the PC's loopback model or use it while the PC is off. Hosting and separate API billing stay unchanged.

## Memory now; training examples next

These are three distinct artifacts:

| Artifact                                   | Used now                                                     | Changes weights |
| ------------------------------------------ | ------------------------------------------------------------ | --------------- |
| Company guidance and explicit owner Memory | Added to relevant app requests                               | No              |
| Reviewed dataset produced by the kit       | Private input for a future training job                      | No              |
| Evaluated LoRA adapter / merged checkpoint | Requires a separately configured training and export process | Yes             |

Conversation history and arbitrary application interactions do not automatically train a model. Use the owner-only conversation/memory export as private review material. Copy selected prompts into your own `reviewed.jsonl` using `feedback.example.jsonl`'s exact fields. Correct each answer, classify evidence, retain public sources, remove private or credential material and mark both `reviewed` and `authorized_for_training` true only after actual review. Supply a timezone-bearing ISO `reviewed_at`. The fictional example intentionally starts unapproved.

With Python 3.12 installed, in the extracted kit folder:

```powershell
py -3.12 .\Prepare-Training.py --input .\reviewed.jsonl --output-dir .\training-output
```

The standard-library script validates every row before writing, rejects duplicate task/prompt pairs and likely credential patterns, and creates a deterministic 80/20 train/holdout split in a **new** directory. At least five distinct records are required to make a split; five is not evidence of a useful training set. It writes `train.jsonl`, `holdout.jsonl` and `summary.json`, explicitly recording `weights_trained: false`. No data is uploaded, no model is trained, and no existing output directory is overwritten. Automated checks do not replace privacy review or source verification. Dataset directories are ignored by Git.

For an actual fine-tune, first collect varied, corrected, authorized examples across audits, drafts, research plans and database help. Keep evaluation businesses separate from training businesses to avoid leakage; the automatic prompt-level split cannot infer related companies or near-duplicate examples. Freeze a separate holdout before comparing changes. A validated CUDA/PyTorch environment, compatible training library and export path are still required. Inference fitting in 8 GB does not prove training will fit; short sequences, a smaller base and low-rank adapters may be needed. The setup kit does **not** implement or claim a completed LoRA training run.

Run the kit's `evaluation.json` cases manually before relying on a profile: missing evidence must remain unverified, unknown budgets stay unknown, email remains draft-only, no disconnected research is claimed, and cross-organization requests are refused. Add representative operator-reviewed cases and compare baseline versus candidate responses. No accuracy or sales outcome is claimed from these synthetic cases.

## Packaging and verification

Profiles preserve the upstream chat/tool template and include the Qwen Apache 2.0 license. Both base manifest digests are pinned in `profiles.json`. The app and standalone profile share `guidance.txt`; standalone assets are explicitly included in web and Windows builds. The setup ZIP contains only a fixed allowlist of public configuration, documentation and scripts—no model weights, credentials, CRM records or private training corpus.

`node --import tsx scripts/package-local-agent.ts` builds and reads back the release ZIP and writes its SHA-256 checksum. Unit tests cover local-only routing, metadata size, capabilities, prompt/output bounds, profile hashes and reviewed-dataset validation/splitting. Browser tests use a synthetic Ollama protocol fixture to exercise selection, authenticated download, origin checks, warm-up, streaming and proposal boundaries. That fixture is not a real-model or RTX 3070 benchmark. Windows CI parses the PowerShell script; its actual installation and GPU test must run on the operator's PC.

Sources: [Qwen3 8B](https://ollama.com/library/qwen3:8b), [Qwen3 4B Instruct](https://ollama.com/library/qwen3:4b-instruct), [Modelfile](https://docs.ollama.com/modelfile), [OpenAI compatibility](https://docs.ollama.com/api/openai-compatibility), [GPU support](https://docs.ollama.com/gpu), [memory and preloading](https://docs.ollama.com/faq).
