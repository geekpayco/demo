#!/usr/bin/env bash

# Exit script as soon as a command fails.
set -e

DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" >/dev/null 2>&1 && pwd )"

docker run -i -v $DIR/..:/build -w /build -u $(id -u) \
     --cap-add=SYS_PTRACE --security-opt seccomp=unconfined \
     -e RUSTFLAGS='-C link-arg=-s' \
     nearprotocol/contract-builder \
     /bin/bash -c "rustup install stable; rustup default stable; \
                   rustup target add wasm32-unknown-unknown; \
                   cargo build --target wasm32-unknown-unknown --release"

# Output is here: $DIR/../target/wasm32-unknown-unknown/release/geekpay.wasm
