import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
const mocks = vi.hoisted(() => ({ show: vi.fn() }));
vi.mock("@/lib/ads", () => ({ showNativeRewarded: mocks.show }));
vi.mock("sonner", () => ({ toast: { info: vi.fn(), error: vi.fn() } }));
import { useRewardGate } from "./RewardGate";
function Harness() {
  const reward = useRewardGate();
  const [count, setCount] = useState(0);
  return <><button onClick={async () => { if (await reward.request("Go live")) setCount((c) => c + 1); }}>Enter</button><output data-testid="actions">{count}</output>{reward.dialog}</>;
}
afterEach(() => { cleanup(); vi.clearAllMocks(); });
describe("one rewarded ad per live action", () => {
  it("does not enter when consent is declined", async () => {
    render(<Harness />); fireEvent.click(screen.getByText("Enter")); fireEvent.click(screen.getByText("Not now"));
    expect(mocks.show).not.toHaveBeenCalled(); expect(screen.getByTestId("actions")).toHaveTextContent("0");
  });
  it("runs the action once only after one completed reward", async () => {
    mocks.show.mockResolvedValue(true); render(<Harness />); fireEvent.click(screen.getByText("Enter")); fireEvent.click(screen.getByText("Watch ad and continue"));
    await waitFor(() => expect(screen.getByTestId("actions")).toHaveTextContent("1")); expect(mocks.show).toHaveBeenCalledTimes(1);
  });
  it("never grants entry for an incomplete reward", async () => {
    mocks.show.mockResolvedValue(false); render(<Harness />); fireEvent.click(screen.getByText("Enter")); fireEvent.click(screen.getByText("Watch ad and continue"));
    await waitFor(() => expect(screen.queryByText("Watch ad and continue")).not.toBeInTheDocument()); expect(screen.getByTestId("actions")).toHaveTextContent("0");
  });
});
