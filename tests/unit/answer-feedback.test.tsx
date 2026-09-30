import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { AnswerFeedback } from "@/components/assistant/answer-feedback"
import { TooltipProvider } from "@/components/ui/tooltip"
import type { ChatMessage } from "@/lib/api/types"

const answer: ChatMessage = {
  id: "m2",
  role: "assistant",
  content: "INC-1035 is open.",
  tool_calls: [],
  citations: [],
  model: "qwen2.5:3b",
  meta: {
    prompt_version: "e61e1463f923",
    model: "qwen2.5:3b",
    rounds: 2,
    duration_ms: 41200,
    request_id: "req-1",
  },
  feedback: null,
  created_at: "2026-09-28T09:00:00Z",
}

function renderFeedback(
  message: ChatMessage,
  onRate = vi.fn().mockResolvedValue(undefined),
) {
  render(
    <TooltipProvider>
      <AnswerFeedback message={message} onRate={onRate} />
    </TooltipProvider>,
  )
  return onRate
}

describe("AnswerFeedback", () => {
  it("rates an answer up, and a second click clears it", async () => {
    const user = userEvent.setup()
    const onRate = renderFeedback(answer)

    await user.click(screen.getByRole("button", { name: "Good answer" }))
    expect(onRate).toHaveBeenLastCalledWith("m2", { rating: "up", note: null })
    expect(await screen.findByRole("status")).toHaveTextContent("Thanks")
  })

  it("clears an existing thumbs-up", async () => {
    const user = userEvent.setup()
    const onRate = renderFeedback({ ...answer, feedback: { rating: "up", note: null } })

    expect(screen.getByRole("button", { name: "Good answer" })).toHaveAttribute(
      "aria-pressed",
      "true",
    )
    await user.click(screen.getByRole("button", { name: "Good answer" }))
    expect(onRate).toHaveBeenLastCalledWith("m2", null)
  })

  it("asks what was wrong before sending a thumbs-down", async () => {
    const user = userEvent.setup()
    const onRate = renderFeedback(answer)

    await user.click(screen.getByRole("button", { name: "Bad answer" }))
    expect(onRate).not.toHaveBeenCalled()
    await user.click(screen.getByRole("button", { name: "Missing or wrong source" }))
    await user.type(
      screen.getByPlaceholderText(/what should it have said/i),
      "Cite the runbook",
    )
    await user.click(screen.getByRole("button", { name: "Send feedback" }))

    expect(onRate).toHaveBeenCalledWith("m2", {
      rating: "down",
      note: "Missing or wrong source: Cite the runbook",
    })
  })

  it("shows how the answer was produced", async () => {
    const user = userEvent.setup()
    renderFeedback(answer)

    await user.hover(
      screen.getByRole("button", { name: /how this answer was produced/i }),
    )

    expect(await screen.findByText("e61e1463f923")).toBeInTheDocument()
    expect(screen.getByText("41.2 s")).toBeInTheDocument()
  })

  it("says so when the rating cannot be saved", async () => {
    const user = userEvent.setup()
    renderFeedback(answer, vi.fn().mockRejectedValue(new TypeError("Failed to fetch")))

    await user.click(screen.getByRole("button", { name: "Good answer" }))

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /could not save your rating/i,
    )
  })
})
