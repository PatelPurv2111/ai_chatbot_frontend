import { fireEvent, render, screen, within } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { AnswerText, parseBlocks } from "@/components/assistant/answer-text"

describe("ticket answer tables", () => {
  it("renders semantic headers and links only returned ticket IDs", () => {
    const open = vi.fn()
    render(
      <AnswerText
        content={
          "| Ticket number | Category |\n| --- | --- |\n| INC-DEMO-2001 | Network |\n| INC-9999 | Access |\n\nShowing 1–2 of 52 matching tickets. Ask next page to continue."
        }
        citations={new Map()}
        tickets={new Set(["INC-DEMO-2001"])}
        onCite={() => {}}
        onOpenTicket={open}
      />,
    )
    const table = screen.getByRole("table")
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((el) => el.textContent),
    ).toEqual(["Ticket number", "Category"])
    expect(within(table).getAllByRole("row")).toHaveLength(3)
    fireEvent.click(screen.getByRole("button", { name: "INC-DEMO-2001" }))
    expect(open).toHaveBeenCalledWith("INC-DEMO-2001")
    expect(screen.queryByRole("button", { name: "INC-9999" })).not.toBeInTheDocument()
    expect(table.parentElement).toHaveClass("overflow-x-auto")
    expect(screen.getByText(/Showing 1–2 of 52/)).toBeInTheDocument()
  })

  it("preserves one-column tables, empty cells and escaped pipes", () => {
    expect(parseBlocks("| Ticket number |\n| --- |\n| INC-1 |")).toEqual([
      { kind: "table", headers: ["Ticket number"], rows: [["INC-1"]] },
    ])
    expect(parseBlocks("| A | B |\n| --- | --- |\n| x\\|y | |")).toEqual([
      { kind: "table", headers: ["A", "B"], rows: [["x|y", ""]] },
    ])
  })

  it("keeps fenced tables as code and malformed tables as text", () => {
    const code = parseBlocks("```text\n| ID |\n| --- |\n| INC-1 |\n```")
    expect(code[0].kind).toBe("code")
    expect(parseBlocks("| A | B |\n| --- |").some((b) => b.kind === "table")).toBe(false)
  })

  it("never interprets raw HTML in a table cell", () => {
    const { container } = render(
      <AnswerText
        content={'| Ticket number |\n| --- |\n| <img src=x onerror="alert(1)"> |'}
        citations={new Map()}
        tickets={new Set()}
        onCite={() => {}}
        onOpenTicket={() => {}}
      />,
    )
    expect(container.querySelector("img")).toBeNull()
    expect(screen.getByRole("cell")).toHaveTextContent("<img")
  })
})
