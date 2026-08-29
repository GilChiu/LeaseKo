/**
 * Pass-through layout for the /portal segment. The renter shell lives in the
 * (app) route group and the centered auth screens in the (auth) group, so this
 * level imposes no chrome (login/activate must not render the sidebar).
 */
export default function PortalSegmentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
