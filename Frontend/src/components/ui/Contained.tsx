import { Component, type ReactNode } from 'react'

/** Keeps a failure inside one section: the rest of the page stays, `fallback` takes its place. */
export class Contained extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
