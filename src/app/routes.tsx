import { createHashRouter, Navigate } from "react-router";
import { UserApp } from "./UserApp";
import { AppError } from "./components/AppError";

export const router = createHashRouter([
  { path: "/", Component: UserApp, errorElement: <AppError /> },
  { path: "/:screen", Component: UserApp, errorElement: <AppError /> },
  { path: "/:screen/:id", Component: UserApp, errorElement: <AppError /> },
  { path: "*", element: <Navigate to="/" replace /> },
]);
