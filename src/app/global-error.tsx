"use client"

export default function GlobalError({
  retry,
}: {
  error: Error & { digest?: string }
  retry: () => void
}) {
  return (
    <html lang="en">
      <body>
        <main
          style={{
            alignItems: "center",
            display: "flex",
            fontFamily: "system-ui, sans-serif",
            justifyContent: "center",
            minHeight: "100vh",
            padding: "24px",
          }}
        >
          <div>
            <h1>Application error</h1>
            <p>Please try loading the application again.</p>
            <button onClick={retry} type="button">
              Try again
            </button>
          </div>
        </main>
      </body>
    </html>
  )
}
