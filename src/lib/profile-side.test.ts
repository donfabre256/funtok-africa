import { describe, expect, it } from "vitest";
import { profilePhotoUpdate, readFunPosts } from "./profile-side";
describe("independent profile settings", () => {
  it("changes only the Chat photo when uploading on Chat", () => {
    expect(profilePhotoUpdate("chat", "avatars/chat-photo")).toEqual({ chat_avatar_url: "avatars/chat-photo" });
  });
  it("changes only the Fun photo when uploading on Fun", () => {
    expect(profilePhotoUpdate("fun", "avatars/fun-photo")).toEqual({ avatar_url: "avatars/fun-photo" });
  });
  it("keeps Fun post defaults separate from Chat and other accounts", () => {
    localStorage.setItem("funtok:fun:me:post-defaults", JSON.stringify({ visibility: "private", comments: false, duet: false }));
    expect(readFunPosts("me")).toEqual({ visibility: "private", comments: false, duet: false });
    expect(readFunPosts("other")).toEqual({ visibility: "public", comments: true, duet: true });
  });
});