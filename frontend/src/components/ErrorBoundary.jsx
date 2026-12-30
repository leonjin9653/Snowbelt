import { Component } from 'react'

// Catches a crash while rendering anything inside it and shows a way out,
// instead of React's default of an empty white page. Error boundaries must be
// class components: React has no hook for this yet.
export class ErrorBoundary extends Component {
  state = { crashed: false }

  static getDerivedStateFromError() {
    return { crashed: true }
  }

  componentDidCatch(error, info) {
    console.error('snowbelt crashed while rendering', error, info.componentStack)
  }

  render() {
    if (!this.state.crashed) return this.props.children
    // A small part of a page can give its own fallback (null shows nothing)
    if (this.props.fallback !== undefined) return this.props.fallback
    return (
      <div className="crash error-note" role="alert">
        <p>Something went wrong showing conditions. Reload the page to try again.</p>
        <button type="button" onClick={() => window.location.reload()}>
          Reload the page
        </button>
      </div>
    )
  }
}
