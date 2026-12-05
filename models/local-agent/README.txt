iR Agent local profile setup

This kit contains configuration and business guidance, not newly trained model weights.
Balanced: Qwen3 8B Q4_K_M, about 5.2 GB of base weights, 8K context.
Fast: Qwen3 4B Instruct Q4_K_M, about 2.5 GB, 8K context.
Balanced targets the founder's RTX 3070 (normally 8 GB VRAM), i7 and 32 GB RAM. Actual speed/GPU placement must be tested on the PC. Close games/video applications if VRAM is occupied. Fast is an alternative if Balanced spills onto CPU.

1. Install/update Ollama from https://ollama.com/download/windows and keep it running. Open a new PowerShell window. No Ollama cloud login or API key is required.
2. Extract this ZIP. Open that extracted folder in Explorer, type powershell into its address bar and press Enter.
3. Run this single command (do not copy a PS prompt):
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Setup-iR-Agent.ps1

For the smaller alternative, run:
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Setup-iR-Agent.ps1 -Profile fast

Setup downloads the selected base, checks its manifest digest, creates a named profile, warms it and runs one short non-private connectivity prompt. The files inherit the base chat/tool template. No cloud account, provider purchase, CRM mutation, external message or training job is activated. Allow at least 12 GB free disk for the base/runtime/download workspace. Profiles reuse existing model blobs.

4. In the bundled iRRELEVANT OS Windows app, Agent settings -> Model -> Local Ollama -> Check installed local models -> irrelevant-agent:8b (or irrelevant-agent:fast) -> Save agent settings. Save your Company direction and Operating principles in Memory. Then warm the selected model and start a new chat. Live app context and owner notes are supplied per request; standalone Ollama cannot inspect your CRM or send email.
5. Run ollama ps while the model is responding. Prefer 100% GPU. Run evaluation.json's synthetic cases and review outputs. Connectivity, model size and a GPU label do not prove audit quality or sales outcomes.

Learning and future fine-tuning

Explicit saved Memory is used now. Conversation history does not automatically update weights. Use the app's owner-only conversation/memory export as private review material; do not feed the raw export directly into training. Copy selected prompts into your own reviewed.jsonl using feedback.example.jsonl's exact fields. Correct the answer, classify evidence, preserve sources, remove private/credential material and set reviewed and authorized_for_training to true only after actual review. Supply an ISO reviewed_at timestamp with timezone. Five records is only the minimum for producing separate files, not enough evidence of a useful training dataset.

With Python 3.12 installed, run:
py -3.12 .\Prepare-Training.py --input .\reviewed.jsonl --output-dir .\training-output

The tool validates all rows, rejects likely credential patterns/duplicate prompts, reserves a deterministic 20% holdout and writes train.jsonl, holdout.jsonl and summary.json to a NEW directory. It never uploads data or trains weights. Automated checks do not replace privacy review or source verification. Keep these files private and out of Git. Never train on holdout.

Actual LoRA/QLoRA training needs a separately validated CUDA/PyTorch training environment and a sufficiently varied, authorized dataset. An 8 GB GPU's inference fit does not prove training fit. A smaller base, short sequences and low-rank adapters may be necessary; benchmark memory before choosing. No fine-tuned checkpoint is claimed in this kit.

Later packaging

Keep profiles.json, base manifests, model license, guidance revision, runtime/version record and evaluation results together. Pin and verify model/runtime artifacts; keep licenses and original model attribution. These profiles are based on Qwen, not proprietary foundation models. No model weights are inside this ZIP. Package approved weights/adapters only after device validation, quality evaluation and license review. Backend credentials, private conversations and training datasets never belong in a distributable installer.

Ollama documentation: https://docs.ollama.com/modelfile
Qwen base/Apache 2.0 license attribution: https://ollama.com/library/qwen3:8b and https://ollama.com/library/qwen3:4b-instruct
The profile modifies settings and adds iRRELEVANT guidance. Original model ownership and LICENSE-Qwen.txt remain intact.
