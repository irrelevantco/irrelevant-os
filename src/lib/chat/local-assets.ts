// Public configuration only. Never add workspace data, credentials or model weights.
export const LOCAL_SETUP_FILES = [
  "Setup-iR-Agent.ps1",
  "Profile8b.Modelfile",
  "ProfileFast.Modelfile",
  "profiles.json",
  "base-8b.manifest.json",
  "base-fast.manifest.json",
  "guidance.txt",
  "LICENSE-Qwen.txt",
  "README.txt",
  "Prepare-Training.py",
  "feedback.example.jsonl",
  "evaluation.json",
] as const;
