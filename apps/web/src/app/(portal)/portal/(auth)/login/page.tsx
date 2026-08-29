import { SignIn } from "@clerk/nextjs";

export default function PortalLoginPage() {
  return (
    <SignIn
      routing="hash"
      signUpUrl="/portal/activate"
      fallbackRedirectUrl="/portal"
    />
  );
}
