# CUT source provenance

Recovered from the user's Drive file `iRRELEVANT-CUT-0.3.0-Windows-Setup.zip`, supplied for integration into iRRELEVANT OS. The Windows Go/WebView2 installer was inspected, not executed. Its embedded source ZIP includes the FastAPI worker, FFmpeg/Whisper media code, editing tools, HTML/CSS/JavaScript, assets and platform dependency locks.

Integration changes replace standalone browser-session minting with mandatory server-token authorization, route all browser requests through OS owner authentication, remove the duplicate application sidebar, and add bounded runtime lifecycle/workspace isolation. Existing source media libraries are not bundled or modified. `THIRD_PARTY_NOTICES.txt` retains the original notices; the Windows wheel lock retains its source URLs and hashes. No Python, FFmpeg or speech-model binaries are committed here. Any future binary distribution must carry the relevant licenses/notices for what it actually includes.

The original package contained a stale internal FastAPI 0.2.0 version string; the integrated source identifies its recovered 0.3.0 edition explicitly. This is not evidence of an independent model or fully verified Adobe compatibility.
