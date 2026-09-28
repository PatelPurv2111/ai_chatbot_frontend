"use client"

import { SearchIcon, XIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

export const ALL = "all"

const statusItems = [
  { value: ALL, label: "All statuses" },
  { value: "Open", label: "Open" },
  { value: "In progress", label: "In progress" },
  { value: "Resolved", label: "Resolved" },
]

const priorityItems = [
  { value: ALL, label: "All priorities" },
  { value: "Critical", label: "Critical" },
  { value: "High", label: "High" },
  { value: "Medium", label: "Medium" },
  { value: "Low", label: "Low" },
]

export type TicketFilterState = { query: string; status: string; priority: string }

export const emptyFilters: TicketFilterState = { query: "", status: ALL, priority: ALL }

function FilterSelect({
  label,
  items,
  value,
  onChange,
}: {
  label: string
  items: { value: string; label: string }[]
  value: string
  onChange: (value: string) => void
}) {
  return (
    <Select items={items} value={value} onValueChange={(next) => onChange(next ?? ALL)}>
      <SelectTrigger aria-label={label} className="w-full sm:w-40">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export function TicketFilters({
  filters,
  onChange,
}: {
  filters: TicketFilterState
  onChange: (filters: TicketFilterState) => void
}) {
  const isFiltered =
    filters.query !== "" || filters.status !== ALL || filters.priority !== ALL

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <div className="relative flex-1">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          aria-label="Search tickets"
          className="pl-8"
          maxLength={200}
          placeholder="Search by ID, subject or category"
          type="search"
          value={filters.query}
          onChange={(event) => onChange({ ...filters, query: event.target.value })}
        />
      </div>
      <FilterSelect
        label="Filter by status"
        items={statusItems}
        value={filters.status}
        onChange={(status) => onChange({ ...filters, status })}
      />
      <FilterSelect
        label="Filter by priority"
        items={priorityItems}
        value={filters.priority}
        onChange={(priority) => onChange({ ...filters, priority })}
      />
      {isFiltered && (
        <Button variant="ghost" onClick={() => onChange(emptyFilters)}>
          <XIcon data-icon="inline-start" />
          Reset
        </Button>
      )}
    </div>
  )
}
