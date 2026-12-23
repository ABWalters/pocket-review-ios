use std::io::{BufRead, BufReader, Write};
use std::process::{Child, Command, Stdio};
use std::sync::{Arc, Mutex};
use std::sync::mpsc;
use std::thread;
use std::time::Duration;

use rune_embed::{EmbedOptions, build_app, encode_event_json, parse_command_json};

struct Helper(Child);

impl Drop for Helper {
    fn drop(&mut self) {
        if self.0.try_wait().ok().flatten().is_none() {
            let _ = self.0.kill();
        }
        let _ = self.0.wait();
    }
}

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let exe = std::env::current_exe()?;
    let root = exe.parent().ok_or("host has no parent directory")?;
    let helper = Command::new(root.join("node"))
        .arg(root.join("helper.cjs"))
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::inherit())
        .spawn()?;
    let mut helper = Helper(helper);
    let helper_stdin = Arc::new(Mutex::new(
        helper.0.stdin.take().ok_or("helper stdin unavailable")?,
    ));
    let helper_stdout = helper.0.stdout.take().ok_or("helper stdout unavailable")?;
    let (app, handle) = build_app(
        EmbedOptions::new()
            .title("Readthrough Inbox")
            .size(960.0, 760.0),
    );
    let event_input = Arc::clone(&helper_stdin);
    handle.set_on_event(move |event| {
        if let Ok(line) = encode_event_json(&event)
            && let Ok(mut input) = event_input.lock()
        {
            let _ = writeln!(input, "{line}");
            let _ = input.flush();
        }
    });

    let commands = handle.clone();
    let (startup_tx, startup_rx) = mpsc::sync_channel(1);
    thread::spawn(move || {
        let mut published = false;
        for line in BufReader::new(helper_stdout).lines() {
            let Ok(line) = line else { break };
            match parse_command_json(&line) {
                Ok(command) => {
                    if !commands.dispatch(command) {
                        break;
                    }
                    if !published {
                        published = true;
                        let _ = startup_tx.send(());
                    }
                }
                Err(error) => eprintln!("invalid helper command: {error}"),
            }
        }
    });

    startup_rx
        .recv_timeout(Duration::from_secs(10))
        .map_err(|error| format!("helper did not publish its first tree: {error}"))?;
    app.try_run().map_err(|error| format!("Rune app failed: {error}"))?;
    handle.unmount();
    drop(helper_stdin);
    // Drop kills and waits even when try_run returns an error.
    drop(helper);
    Ok(())
}
