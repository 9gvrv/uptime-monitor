import {
  Activity,
  CircleCheck,
  CirclePause,
  CircleX,
  Clock3,
  ExternalLink,
  Server,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const palette = [
  { name: "Background", color: "bg-background", text: "text-foreground" },
  { name: "Card / popover", color: "bg-card", text: "text-card-foreground" },
  { name: "Secondary / muted", color: "bg-muted", text: "text-foreground" },
  { name: "Border", color: "bg-border", text: "text-foreground" },
  { name: "Input", color: "bg-input", text: "text-foreground" },
  { name: "Foreground", color: "bg-foreground", text: "text-background" },
  {
    name: "Muted foreground",
    color: "bg-muted-foreground",
    text: "text-background",
  },
  {
    name: "Primary",
    color: "bg-primary",
    text: "text-primary-foreground",
  },
  {
    name: "Sidebar",
    color: "bg-sidebar",
    text: "text-sidebar-foreground",
  },
  {
    name: "Status up",
    color: "bg-status-up",
    text: "text-primary-foreground",
  },
  {
    name: "Status down",
    color: "bg-status-down",
    text: "text-primary-foreground",
  },
  {
    name: "Status paused",
    color: "bg-status-paused",
    text: "text-primary-foreground",
  },
];

export default function StyleguidePage() {
  return (
    <main className="min-h-screen px-4 py-6 lg:px-6">
      <div className="flex w-full flex-col gap-8">
        <header className="flex items-start justify-between gap-4">
          <div>
            <p className="mb-2 text-xs text-muted-foreground">
              Uptime Monitor · Interface foundations
            </p>
            <h1 className="text-2xl font-semibold tracking-tight">
              Styleguide<span className="text-primary">.</span>
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Color, type, and component references. Switch themes to check
              parity.
            </p>
          </div>
          <ThemeToggle />
        </header>

        <section aria-labelledby="palette-title" className="flex flex-col gap-4">
          <div>
            <h2 className="text-base font-medium" id="palette-title">
              Palette
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Semantic tokens adapt to the selected theme.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {palette.map((swatch) => (
              <div
                className="overflow-hidden rounded-xl border border-border bg-card"
                key={swatch.name}
              >
                <div
                  className={`flex h-16 items-end p-3 ${swatch.color} ${swatch.text}`}
                >
                  <span aria-hidden="true" className="text-xs font-medium">
                    Aa 0123
                  </span>
                </div>
                <p className="px-3 py-2 text-xs text-muted-foreground">
                  {swatch.name}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="type-title" className="flex flex-col gap-4">
          <div>
            <h2 className="text-base font-medium" id="type-title">
              Type scale
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Geist Sans for interface text; Geist Mono for identifiers and
              measurements.
            </p>
          </div>
          <Card>
            <CardContent className="flex flex-col gap-4 pt-5">
              <p className="text-2xl font-semibold tracking-tight">
                Page title<span className="text-primary">.</span>
              </p>
              <p className="text-base font-medium">Section title</p>
              <p className="text-sm">Body text for labels and descriptions.</p>
              <p className="text-xs text-muted-foreground">
                Caption text for supporting context.
              </p>
              <Separator />
              <p className="font-mono text-sm tabular-nums">
                monitor-7f3a · 42 ms · https://status.example.com
              </p>
            </CardContent>
          </Card>
        </section>

        <section aria-labelledby="components-title" className="flex flex-col gap-4">
          <div>
            <h2 className="text-base font-medium" id="components-title">
              Components
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              The initialized shadcn/ui component set.
            </p>
          </div>
          <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle>Buttons</CardTitle>
                <CardDescription>Variants and disabled state.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                <Button>Primary</Button>
                <Button variant="secondary">Secondary</Button>
                <Button variant="outline">Outline</Button>
                <Button variant="ghost">Ghost</Button>
                <Button disabled>Disabled</Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Card</CardTitle>
                <CardDescription>Border-led surface depth.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-3 rounded-lg border border-border bg-muted p-3">
                  <Server aria-hidden="true" className="size-4 text-primary" />
                  <div>
                    <p className="text-sm font-medium">api.example.com</p>
                    <p className="font-mono text-xs tabular-nums text-muted-foreground">
                      99.98% uptime · 42 ms
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Input and label</CardTitle>
                <CardDescription>Default and disabled fields.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="monitor-url">Monitor URL</Label>
                  <Input
                    autoComplete="url"
                    id="monitor-url"
                    placeholder="https://example.com"
                    type="url"
                  />
                </div>
                <Input aria-label="Disabled input" disabled value="Disabled" />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Badges</CardTitle>
                <CardDescription>
                  Status always pairs color with an icon and label.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                <Badge variant="status-up">
                  <CircleCheck aria-hidden="true" /> Up
                </Badge>
                <Badge variant="status-down">
                  <CircleX aria-hidden="true" /> Down
                </Badge>
                <Badge variant="status-paused">
                  <CirclePause aria-hidden="true" /> Paused
                </Badge>
                <Badge variant="outline">Outline</Badge>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Dropdown menu</CardTitle>
                <CardDescription>Keyboard-accessible actions.</CardDescription>
              </CardHeader>
              <CardContent>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button aria-label="Open monitor actions" variant="outline">
                      Monitor actions
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start">
                    <DropdownMenuItem>View details</DropdownMenuItem>
                    <DropdownMenuItem>Pause monitor</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Select</CardTitle>
                <CardDescription>Token-based focused options.</CardDescription>
              </CardHeader>
              <CardContent>
                <Label className="mb-2 block" htmlFor="check-interval">
                  Check interval
                </Label>
                <Select defaultValue="60">
                  <SelectTrigger aria-label="Check interval" id="check-interval">
                    <SelectValue placeholder="Choose an interval" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="30">30 seconds</SelectItem>
                    <SelectItem value="60">60 seconds</SelectItem>
                    <SelectItem value="300">5 minutes</SelectItem>
                  </SelectContent>
                </Select>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Separator</CardTitle>
                <CardDescription>Quiet structural division.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <p className="text-sm">Latest check completed</p>
                <Separator />
                <p className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Clock3 aria-hidden="true" className="size-4" />
                  2 minutes ago
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Skeleton</CardTitle>
                <CardDescription>Loading placeholder.</CardDescription>
              </CardHeader>
              <CardContent aria-label="Loading monitor summary" className="flex gap-3">
                <Skeleton className="size-10 rounded-lg" />
                <div className="flex flex-1 flex-col gap-2">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-full" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Tooltip</CardTitle>
                <CardDescription>Additional context on demand.</CardDescription>
              </CardHeader>
              <CardContent>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button aria-label="About monitor checks" size="icon" variant="outline">
                      <Activity aria-hidden="true" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Checks run on the selected interval.</TooltipContent>
                </Tooltip>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Sheet</CardTitle>
                <CardDescription>Responsive side panel.</CardDescription>
              </CardHeader>
              <CardContent>
                <Sheet>
                  <SheetTrigger asChild>
                    <Button variant="outline">
                      Open sheet <ExternalLink aria-hidden="true" />
                    </Button>
                  </SheetTrigger>
                  <SheetContent>
                    <SheetHeader>
                      <SheetTitle>Monitor details</SheetTitle>
                      <SheetDescription>
                        A preview of the shadcn sheet surface and focus states.
                      </SheetDescription>
                    </SheetHeader>
                  </SheetContent>
                </Sheet>
              </CardContent>
            </Card>
          </div>
        </section>
      </div>
    </main>
  );
}
