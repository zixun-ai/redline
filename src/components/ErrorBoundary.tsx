import { Component, type ReactNode } from "react";

export class ErrorBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return <main className="mx-auto mt-24 max-w-md space-y-4 p-6">
      <h1>编辑器无法显示</h1>
      <p>请重新载入页面，再继续编辑。</p>
      <button onClick={() => window.location.reload()}>重新载入</button>
    </main>;
  }
}
