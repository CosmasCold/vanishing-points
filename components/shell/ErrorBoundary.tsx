"use client";

import React, { Component, ErrorInfo, ReactNode } from "react";

interface ErrorBoundaryProps {
  children: ReactNode;
  fallbackTitle?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("[Vanishing Points ErrorBoundary caught error]:", error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="error-boundary"
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "#070707",
            color: "#d8cfb8",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: "Georgia, serif",
            zIndex: 999999,
            padding: "24px",
            textAlign: "center",
          }}
        >
          <div
            style={{
              fontSize: "11px",
              letterSpacing: "0.2em",
              textTransform: "uppercase",
              color: "#857b68",
              marginBottom: "12px",
            }}
          >
            THE ARCHIVE · RECOVERY NOTICE
          </div>
          <h2
            style={{
              fontSize: "18px",
              letterSpacing: "0.08em",
              fontWeight: "normal",
              margin: "0 0 16px 0",
              color: "#e8deca",
            }}
          >
            {this.props.fallbackTitle || "Scene Initialization Paused"}
          </h2>
          <p
            style={{
              fontSize: "13px",
              color: "#9f9582",
              maxWidth: "480px",
              lineHeight: "1.6",
              margin: "0 0 24px 0",
            }}
          >
            An asset or rendering context error occurred while presenting this partition.
            The environment has been safely suspended to preserve system state.
          </p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, error: null });
              window.location.reload();
            }}
            style={{
              padding: "10px 22px",
              background: "rgba(183, 154, 88, 0.12)",
              border: "1px solid rgba(183, 154, 88, 0.45)",
              color: "#d8cfb8",
              fontSize: "11px",
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              cursor: "pointer",
            }}
          >
            RE-ESTABLISH CONNECTION
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
