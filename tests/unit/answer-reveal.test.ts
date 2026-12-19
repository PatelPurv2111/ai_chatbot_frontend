import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  AnswerReveal,
  revealDuration,
  revealUnits,
} from "@/components/assistant/answer-reveal"

describe("AnswerReveal", () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())
  function setup() {
    const text = vi.fn()
    const ready = vi.fn()
    return { reveal: new AnswerReveal(text, ready), text, ready }
  }

  it("reveals a completed response over two seconds despite an immediate done", () => {
    const { reveal, text, ready } = setup()
    const answer = "Your account name is Development User."
    reveal.append(answer)
    reveal.finish(answer)
    expect(text).toHaveBeenLastCalledWith("Your")
    expect(ready).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1000)
    expect(text.mock.lastCall![0]).not.toBe(answer)
    vi.advanceTimersByTime(1040)
    expect(text).toHaveBeenLastCalledWith(answer)
    expect(ready).toHaveBeenCalledTimes(1)
    expect(vi.getTimerCount()).toBe(0)
  })

  it("caps long responses at four seconds and preserves exact text", () => {
    const { reveal, text, ready } = setup()
    const answer =
      "Use **NTP or PTP** with `UDP/123`, INC-DEMO-2001 [1].\n\n" + "word ".repeat(200)
    reveal.append(answer)
    reveal.finish(answer)
    vi.advanceTimersByTime(4032)
    expect(text).toHaveBeenLastCalledWith(answer)
    expect(ready).toHaveBeenCalledOnce()
    expect(revealDuration(50)).toBe(2500)
    expect(revealDuration(200)).toBe(4000)
  })

  it("adds no full typing delay to paced greetings", () => {
    const { reveal, text, ready } = setup()
    for (const chunk of ["Hello", " there", " how", " can", " I", " help?"]) {
      reveal.append(chunk)
      vi.advanceTimersByTime(35)
    }
    reveal.finish("Hello there how can I help?")
    expect(text).toHaveBeenLastCalledWith("Hello there how can I help?")
    expect(ready).toHaveBeenCalledOnce()
    expect(vi.getTimerCount()).toBe(0)
  })

  it("clears old text and timers on reset", () => {
    const { reveal, text } = setup()
    reveal.append("This draft will be discarded")
    vi.advanceTimersByTime(100)
    reveal.reset()
    reveal.append("Correct supported answer.")
    reveal.finish("Correct supported answer.")
    vi.advanceTimersByTime(4032)
    expect(text).toHaveBeenLastCalledWith("Correct supported answer.")
    expect(
      text.mock.calls.slice(-5).every(([value]) => !value.includes("discarded")),
    ).toBe(true)
  })

  it("cancel prevents stale callbacks", () => {
    const { reveal, text, ready } = setup()
    reveal.append("An answer that is still revealing")
    reveal.cancel()
    vi.advanceTimersByTime(5000)
    reveal.finish("stale")
    expect(text).not.toHaveBeenCalled()
    expect(ready).not.toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(0)
  })

  it("flush and reduced motion immediately display completed content", () => {
    for (const reduced of [false, true]) {
      const { reveal, text, ready } = setup()
      const answer = "Your account name is Development User."
      reveal.append(answer)
      reveal.finish(answer)
      if (reduced) reveal.setReducedMotion(true)
      else reveal.flush()
      expect(text).toHaveBeenLastCalledWith(answer)
      expect(ready).toHaveBeenCalledOnce()
      expect(vi.getTimerCount()).toBe(0)
    }
  })

  it("shows table-only answers atomically and holds fragmented rows", () => {
    const { reveal, text, ready } = setup()
    const table = "| Ticket number |\n| --- |\n| INC-1 |\n| INC-2 |"
    reveal.append("| Ticket number |\n| --- |\n| INC-")
    vi.advanceTimersByTime(100)
    expect(text.mock.calls.every(([value]) => value === "")).toBe(true)
    reveal.append("1 |\n| INC-2 |")
    reveal.finish(table)
    expect(text).toHaveBeenLastCalledWith(table)
    vi.advanceTimersByTime(150)
    expect(ready).toHaveBeenCalledOnce()
  })

  it("never reveals incomplete code fences or inline Markdown", () => {
    for (const value of ["```shell\nshow system", "**NTP or", "`UDP/", "[source"]) {
      expect(revealUnits(value, false)).toEqual([])
    }
    const { reveal, text } = setup()
    const code = "```shell\nshow system\n```"
    reveal.append(code)
    reveal.finish(code)
    expect(text).toHaveBeenLastCalledWith(code)
  })

  it("finishes within four seconds when a large final chunk arrives late", () => {
    const { reveal, text, ready } = setup()
    reveal.append("Hello ")
    vi.advanceTimersByTime(5000)
    const rest = "word ".repeat(300)
    reveal.append(rest)
    reveal.finish("Hello " + rest)
    vi.advanceTimersByTime(4032)
    expect(text).toHaveBeenLastCalledWith("Hello " + rest)
    expect(ready).toHaveBeenCalledOnce()
  })
})
