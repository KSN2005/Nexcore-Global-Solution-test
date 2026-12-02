import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils/cn";

const buttonVariants = cva(
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-[4px] border text-center text-[0.95rem] font-semibold leading-snug transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-olive active:translate-y-px disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "border-olive bg-olive text-bone hover:border-moss hover:bg-moss active:bg-ink",
        secondary: "border-sage bg-bone/80 text-olive hover:border-olive hover:bg-sage-pale active:bg-sage/35",
        ivory: "border-bone bg-bone text-ink hover:border-parchment hover:bg-parchment active:bg-sage-pale focus-visible:outline-sage",
        outlineLight: "border-sage/70 bg-transparent text-bone hover:border-bone hover:bg-olive/80 active:bg-olive focus-visible:outline-sage",
        ghost: "border-transparent text-olive hover:bg-sage-pale/70 active:bg-sage-pale",
        link: "h-auto min-h-0 border-transparent px-0 py-0.5 text-olive underline underline-offset-4 hover:text-moss",
      },
      size: {
        default: "min-h-11 px-5 py-2.5",
        sm: "min-h-9 px-3.5 py-2 text-sm",
        lg: "min-h-12 px-6 py-3 text-base",
        icon: "size-11 shrink-0 p-0",
      },
    },
    defaultVariants: { variant: "primary", size: "default" },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return <Comp className={cn(buttonVariants({ variant, size }), className)} ref={ref} {...props} />;
  },
);
Button.displayName = "Button";
export { buttonVariants };
