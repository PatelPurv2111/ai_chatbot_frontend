"use client"

import { Popover as Primitive } from "@base-ui/react/popover"
import type { ComponentProps } from "react"
import { cn } from "@/lib/utils"

export const Popover = Primitive.Root
export const PopoverTrigger = Primitive.Trigger
export const PopoverTitle = Primitive.Title

export function PopoverContent({ className, align = "end", ...props }:
  ComponentProps<typeof Primitive.Popup> & {
    align?: ComponentProps<typeof Primitive.Positioner>["align"]
  }) {
  return (
    <Primitive.Portal>
      <Primitive.Positioner align={align} sideOffset={8} collisionPadding={8} className="z-50">
        <Primitive.Popup className={cn(
          "w-80 max-w-[calc(100vw-1rem)] overflow-hidden rounded-xl border bg-card text-card-foreground shadow-xl outline-none",
          className,
        )} {...props} />
      </Primitive.Positioner>
    </Primitive.Portal>
  )
}
