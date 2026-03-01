import { cva, type VariantProps } from "class-variance-authority";
import { twMerge } from "tailwind-merge";

const skeletonVariants = cva("animate-pulse bg-muted rounded", {
  variants: {
    variant: {
      text: "h-4 w-full",
      title: "h-6 w-48",
      heading: "h-8 w-64",
      circle: "rounded-full",
      card: "rounded-xl border border-border bg-card",
      badge: "h-5 w-16 rounded-full",
      chart: "h-48 rounded-lg",
    },
    size: {
      sm: "",
      md: "",
      lg: "",
    },
  },
  defaultVariants: {
    variant: "text",
    size: "md",
  },
});

interface SkeletonProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof skeletonVariants> {}

export function Skeleton({
  className,
  variant,
  size,
  ...props
}: SkeletonProps) {
  return (
    <div
      className={twMerge(skeletonVariants({ variant, size }), className)}
      {...props}
    />
  );
}
