"""Start the packaged worker on a private loopback socket."""
from pathlib import Path
import sys
from threading import Thread

import uvicorn


def main():
    port_file = Path(sys.argv[1])
    config = uvicorn.Config("studio.app:app", host="127.0.0.1", port=0,
                            proxy_headers=False, access_log=False)
    server = uvicorn.Server(config)
    with config.bind_socket() as listener:
        def wait_for_exit():
            sys.stdin.buffer.read(1)
            server.should_exit = True

        Thread(target=wait_for_exit, daemon=True).start()
        port_file.write_text(str(listener.getsockname()[1]), encoding="ascii")
        server.run(sockets=[listener])


if __name__ == "__main__":
    # The desktop bundle adds the app directory to its import path.
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    main()
