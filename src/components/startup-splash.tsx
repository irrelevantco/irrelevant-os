"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { SplashScreen } from "./studio/motion/splash";
import { useStudioBoot } from "./studio/motion/provider";
export function StartupSplash() {
  const login = usePathname() === "/login";
  const { finish, ready } = useStudioBoot();
  useEffect(() => {
    if (login) finish(false);
  }, [login, finish]);
  return login || ready ? null : <SplashScreen />;
}
