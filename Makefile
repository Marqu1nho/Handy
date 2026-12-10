.PHONY: update install up

export PATH := /opt/homebrew/opt/rustup/bin:$(PATH)
export CMAKE_POLICY_VERSION_MINIMUM := 3.5

# Pull upstream Handy, rebase our branches, rebuild and reinstall Handful.
update:
	./scripts/update-handful.sh

# Same as install; muscle memory from the work repos.
up: install

# Build Handful from this checkout and install it into /Applications.
# The name is set here, not in tauri.conf.json, so upstream version bumps never conflict.
install:
	bun install --silent
	bun run tauri build --bundles app --config '{"productName":"Handful","bundle":{"createUpdaterArtifacts":false}}'
	-osascript -e 'quit app "Handful"'
	sleep 2
	ditto src-tauri/target/release/bundle/macos/Handful.app /Applications/Handful.app
	open /Applications/Handful.app
