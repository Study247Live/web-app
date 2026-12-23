import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FollowList } from "@/components/follows/follow-list";
import type { ApiClient } from "@/lib/api/client";

const client = vi.fn();

vi.mock("@/hooks/use-api-client", () => ({
  useApiClient: () => client as ApiClient,
}));

describe("follow list", () => {
  beforeEach(() => client.mockReset());

  it("loads additional pages using the opaque cursor", async () => {
    client
      .mockResolvedValueOnce({
        items: [
          {
            id: "user-1",
            first_name: "Asha",
            last_name: "Perera",
            display_name: "Asha Perera",
            is_following: true,
          },
        ],
        has_more: true,
        next_cursor: "opaque-value",
      })
      .mockResolvedValueOnce({
        items: [
          {
            id: "user-2",
            first_name: "Nimal",
            last_name: "Silva",
            display_name: "Nimal Silva",
            is_following: false,
          },
        ],
        has_more: false,
      });

    const user = userEvent.setup();
    render(
      <FollowList userId="target" relationship="followers" onClose={vi.fn()} />,
    );

    expect(await screen.findByText("Asha Perera")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Load more" }));
    expect(await screen.findByText("Nimal Silva")).toBeInTheDocument();
    expect(client).toHaveBeenLastCalledWith("/users/target/followers", {
      query: { cursor: "opaque-value", limit: 20 },
      signal: undefined,
    });
    expect(
      screen.queryByRole("button", { name: "Load more" }),
    ).not.toBeInTheDocument();
  });

  it("shows an empty state", async () => {
    client.mockResolvedValueOnce({ items: [], has_more: false });

    render(
      <FollowList userId="target" relationship="following" onClose={vi.fn()} />,
    );

    expect(await screen.findByText("No following yet.")).toBeInTheDocument();
  });
});
