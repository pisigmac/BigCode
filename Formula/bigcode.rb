class Bigcode < Formula
  desc "Split-pane cockpit for AI CLIs (tmux for Claude/Codex)"
  homepage "https://bigcode.plexapps.com"
  url "https://github.com/pisigmac/BigCode/archive/refs/heads/main.tar.gz"
  version "1.0.0-preview"
  license "MIT"

  depends_on "node@22"

  def install
    system "npm", "ci", "--omit=dev"
    system "npm", "run", "build"
    libexec.install Dir["*"]
    (bin/"bigcode").write <<~EOS
      #!/bin/bash
      exec "#{Formula["node@22"].opt_bin}/node" "#{libexec}/dist/server/index.js" "$@"
    EOS
    chmod 0755, bin/"bigcode"
  end

  test do
    assert_predicate bin/"bigcode", :exist?
  end
end
