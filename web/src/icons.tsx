/* Interface glyphs from the lucide set (fetched by the taste skill's icons.mjs into src/icons, ISC licence).
   Static files from this repo, rendered inline so they take the text colour. */
import check from "./icons/ui-check.svg?raw";
import chevronDown from "./icons/ui-chevron-down.svg?raw";
import clock from "./icons/ui-clock.svg?raw";
import copy from "./icons/ui-copy.svg?raw";
import eyeOff from "./icons/ui-eye-off.svg?raw";
import eye from "./icons/ui-eye.svg?raw";
import loader from "./icons/ui-loader-circle.svg?raw";
import logOut from "./icons/ui-log-out.svg?raw";
import mapPin from "./icons/ui-map-pin.svg?raw";
import menu from "./icons/ui-menu.svg?raw";
import message from "./icons/ui-message-square.svg?raw";
import plug from "./icons/ui-plug.svg?raw";
import plus from "./icons/ui-plus.svg?raw";
import receipt from "./icons/ui-receipt.svg?raw";
import rotate from "./icons/ui-rotate-ccw.svg?raw";
import search from "./icons/ui-search.svg?raw";
import send from "./icons/ui-send-horizontal.svg?raw";
import shield from "./icons/ui-shield-check.svg?raw";
import bag from "./icons/ui-shopping-bag.svg?raw";
import alert from "./icons/ui-triangle-alert.svg?raw";
import user from "./icons/ui-user-round.svg?raw";
import utensils from "./icons/ui-utensils.svg?raw";
import x from "./icons/ui-x.svg?raw";

const RAW = {
  check, chevronDown, clock, copy, eyeOff, eye, loader, logOut, mapPin, menu, message, plug, plus,
  receipt, rotate, search, send, shield, bag, alert, user, utensils, x,
};
export type IconName = keyof typeof RAW;

const inner = (svg: string) => svg.replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");
const CACHE = Object.fromEntries(Object.entries(RAW).map(([k, v]) => [k, inner(v)])) as Record<IconName, string>;

export function Icon({ name, size = 18, className = "" }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      className={`icon ${className}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      dangerouslySetInnerHTML={{ __html: CACHE[name] }}
    />
  );
}

/** The Twiggy mark: an arch, the door Genie comes through. */
export function Mark({ size = 22 }: { size?: number }) {
  return (
    <svg className="mark" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path fill="currentColor" d="M2.5 21.5V12a9.5 9.5 0 0 1 19 0v9.5h-6V12a3.5 3.5 0 0 0-7 0v9.5z" />
    </svg>
  );
}
