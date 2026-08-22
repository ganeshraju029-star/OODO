import { Link } from "react-router-dom";
import BrandMark from "../components/BrandMark";
import { useAuth } from "../lib/auth";
import { homeRoute } from "../lib/format";

export default function NotFound() {
  const { user } = useAuth();

  return (
    <div className="notfound">
      <BrandMark size={40} />
      <h1 className="display-m">There's nothing at this address.</h1>
      <p className="lede">
        The page may have been renamed, or the link may have been typed by hand. Everything you
        have access to is in the navigation above.
      </p>
      <Link className="btn btn-primary" to={user ? homeRoute(user.role) : "/sign-in"}>
        {user ? "Back to Dayflow" : "Go to sign in"}
      </Link>
    </div>
  );
}
