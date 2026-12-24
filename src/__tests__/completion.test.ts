/**
 * @jest-environment node
 */
import { type NextRequest } from "next/server";
import handler from "@/pages/api/completion";

const mockCreateChatCompletion = jest.fn();
const mockCreateImage = jest.fn();

jest.mock("openai-edge", () => ({
  Configuration: jest.fn(),
  OpenAIApi: jest.fn(() => ({
    createChatCompletion: (...args: unknown[]): unknown =>
      mockCreateChatCompletion(...args),
    createImage: (...args: unknown[]): unknown => mockCreateImage(...args),
  })),
}));

const recipe = {
  slug: "tomato-pasta",
  name: "Tomato Pasta",
  type: "Main Meal",
  duration: 20,
  image: "",
  description: "Pasta with a quick tomato sauce.",
  ingredients: { Pasta: "200 g", Tomato: "3" },
  steps: [{ name: "Boil", description: "Boil the pasta.", timer: 10 }],
};

const jsonResponse = (body: unknown) => new Response(JSON.stringify(body));

const modelAnswers = (content: string | null) =>
  mockCreateChatCompletion.mockResolvedValue(
    jsonResponse({ choices: [{ message: { content } }] })
  );

const imageModelAnswers = (body: unknown) =>
  mockCreateImage.mockResolvedValue(jsonResponse(body));

const generate = async (prompt = "pasta, tomato") => {
  const response = await handler(
    new Request("http://localhost/api/completion", {
      method: "POST",
      body: JSON.stringify({ prompt }),
    }) as NextRequest
  );
  if (!response) throw new Error("The handler returned no response");
  return response;
};

beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(console, "log").mockImplementation(() => undefined);
  jest.spyOn(console, "error").mockImplementation(() => undefined);
  imageModelAnswers({ data: [{ b64_json: "aW1hZ2U=" }] });
});

describe("POST /api/completion", () => {
  it("returns the recipe with its generated photo", async () => {
    modelAnswers(JSON.stringify(recipe));

    const response = await generate();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ...recipe,
      image: "data:image/png;base64,aW1hZ2U=",
    });
  });

  it("sends the ingredients to the text model and the dish to the image model", async () => {
    modelAnswers(JSON.stringify(recipe));

    await generate("eggs, rice");

    expect(JSON.stringify(mockCreateChatCompletion.mock.calls)).toContain(
      "list of ingredients: eggs, rice"
    );
    expect(JSON.stringify(mockCreateImage.mock.calls)).toContain(
      "Tomato Pasta: Pasta with a quick tomato sauce."
    );
  });

  it.each([
    ["a Markdown code fence", "```json\n", "\n```"],
    ["asterisks", "*** ", " ***"],
    ["extra text", "Here is your recipe: ", " Enjoy!"],
  ])("reads the recipe inside %s", async (_, before, after) => {
    modelAnswers(before + JSON.stringify(recipe) + after);

    const response = await generate();

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ name: "Tomato Pasta" });
  });

  it.each([
    ["there are no ingredients", "false", 502],
    ["the JSON is broken", '{ "name": "Tomato Pasta", }', 502],
    ["the answer is empty", null, 404],
  ])("skips the photo when %s", async (_, answer, status) => {
    modelAnswers(answer);

    const response = await generate();

    expect(response.status).toBe(status);
    expect(mockCreateImage).not.toHaveBeenCalled();
  });

  it.each([
    ["an error", { error: { message: "Rate limit" } }],
    ["no image data", { data: [{}] }],
  ])("reports a failure when the image model returns %s", async (_, body) => {
    modelAnswers(JSON.stringify(recipe));
    imageModelAnswers(body);

    expect((await generate()).status).toBe(502);
  });

  it("uses the image URL when the model returns one", async () => {
    modelAnswers(JSON.stringify(recipe));
    imageModelAnswers({ data: [{ url: "https://example.com/pasta.png" }] });

    expect(await (await generate()).json()).toMatchObject({
      image: "https://example.com/pasta.png",
    });
  });
});
