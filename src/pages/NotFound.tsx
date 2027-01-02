import PageTitleCard from "@/components/PageTitleCard";
import { Button } from "@/components/ui/button";
import { Link, useLocation } from "react-router-dom";
import { useEffect } from "react";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="dtt-page flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-xl">
        <PageTitleCard title="404">
          <p className="mt-3 text-xl text-foreground/80">Oops! Page not found</p>
          <Button asChild className="mt-6 font-bold tracking-wider"><Link to="/">Return to Home</Link></Button>
        </PageTitleCard>
      </div>
    </div>
  );
};

export default NotFound;
