#define STB_IMAGE_IMPLEMENTATION
#include "stb_image.h"

#define NOMINMAX
#define WIN32_LEAN_AND_MEAN
#define GLFW_INCLUDE_NONE
#include <winsock2.h>
#include <ws2tcpip.h>
#include <windows.h>
#include <GLFW/glfw3.h>
#include <GL/gl.h>

#include <algorithm>
#include <array>
#include <chrono>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <filesystem>
#include <string>
#include <unordered_map>
#include <vector>

#include <glm/glm.hpp>
#include <glm/gtc/matrix_transform.hpp>
#include <glm/gtc/type_ptr.hpp>

using GLchar = char;
using GLsizeiptr = std::ptrdiff_t;

#ifndef GL_ARRAY_BUFFER
#define GL_ARRAY_BUFFER 0x8892
#endif
#ifndef GL_STATIC_DRAW
#define GL_STATIC_DRAW 0x88E4
#endif
#ifndef GL_DYNAMIC_DRAW
#define GL_DYNAMIC_DRAW 0x88E8
#endif
#ifndef GL_VERTEX_SHADER
#define GL_VERTEX_SHADER 0x8B31
#endif
#ifndef GL_FRAGMENT_SHADER
#define GL_FRAGMENT_SHADER 0x8B30
#endif
#ifndef GL_COMPILE_STATUS
#define GL_COMPILE_STATUS 0x8B81
#endif
#ifndef GL_LINK_STATUS
#define GL_LINK_STATUS 0x8B82
#endif
#ifndef GL_INFO_LOG_LENGTH
#define GL_INFO_LOG_LENGTH 0x8B84
#endif

struct OpenGL {
    using GenVertexArraysFn = void(APIENTRY*)(GLsizei, GLuint*);
    using BindVertexArrayFn = void(APIENTRY*)(GLuint);
    using DeleteVertexArraysFn = void(APIENTRY*)(GLsizei, const GLuint*);
    using GenBuffersFn = void(APIENTRY*)(GLsizei, GLuint*);
    using BindBufferFn = void(APIENTRY*)(GLenum, GLuint);
    using BufferDataFn = void(APIENTRY*)(GLenum, GLsizeiptr, const void*, GLenum);
    using EnableVertexAttribArrayFn = void(APIENTRY*)(GLuint);
    using VertexAttribPointerFn = void(APIENTRY*)(GLuint, GLint, GLenum, GLboolean, GLsizei, const void*);
    using CreateShaderFn = GLuint(APIENTRY*)(GLenum);
    using ShaderSourceFn = void(APIENTRY*)(GLuint, GLsizei, const GLchar* const*, const GLint*);
    using CompileShaderFn = void(APIENTRY*)(GLuint);
    using GetShaderivFn = void(APIENTRY*)(GLuint, GLenum, GLint*);
    using GetShaderInfoLogFn = void(APIENTRY*)(GLuint, GLsizei, GLsizei*, GLchar*);
    using DeleteShaderFn = void(APIENTRY*)(GLuint);
    using CreateProgramFn = GLuint(APIENTRY*)();
    using AttachShaderFn = void(APIENTRY*)(GLuint, GLuint);
    using LinkProgramFn = void(APIENTRY*)(GLuint);
    using GetProgramivFn = void(APIENTRY*)(GLuint, GLenum, GLint*);
    using GetProgramInfoLogFn = void(APIENTRY*)(GLuint, GLsizei, GLsizei*, GLchar*);
    using DeleteProgramFn = void(APIENTRY*)(GLuint);
    using UseProgramFn = void(APIENTRY*)(GLuint);
    using GetUniformLocationFn = GLint(APIENTRY*)(GLuint, const GLchar*);
    using UniformMatrix4fvFn = void(APIENTRY*)(GLint, GLsizei, GLboolean, const GLfloat*);
    using Uniform3fFn = void(APIENTRY*)(GLint, GLfloat, GLfloat, GLfloat);
    using Uniform4fFn = void(APIENTRY*)(GLint, GLfloat, GLfloat, GLfloat, GLfloat);
    using Uniform1iFn = void(APIENTRY*)(GLint, GLint);

    GenVertexArraysFn GenVertexArrays = nullptr;
    BindVertexArrayFn BindVertexArray = nullptr;
    DeleteVertexArraysFn DeleteVertexArrays = nullptr;
    GenBuffersFn GenBuffers = nullptr;
    BindBufferFn BindBuffer = nullptr;
    BufferDataFn BufferData = nullptr;
    EnableVertexAttribArrayFn EnableVertexAttribArray = nullptr;
    VertexAttribPointerFn VertexAttribPointer = nullptr;
    CreateShaderFn CreateShader = nullptr;
    ShaderSourceFn ShaderSource = nullptr;
    CompileShaderFn CompileShader = nullptr;
    GetShaderivFn GetShaderiv = nullptr;
    GetShaderInfoLogFn GetShaderInfoLog = nullptr;
    DeleteShaderFn DeleteShader = nullptr;
    CreateProgramFn CreateProgram = nullptr;
    AttachShaderFn AttachShader = nullptr;
    LinkProgramFn LinkProgram = nullptr;
    GetProgramivFn GetProgramiv = nullptr;
    GetProgramInfoLogFn GetProgramInfoLog = nullptr;
    DeleteProgramFn DeleteProgram = nullptr;
    UseProgramFn UseProgram = nullptr;
    GetUniformLocationFn GetUniformLocation = nullptr;
    UniformMatrix4fvFn UniformMatrix4fv = nullptr;
    Uniform3fFn Uniform3f = nullptr;
    Uniform4fFn Uniform4f = nullptr;
    Uniform1iFn Uniform1i = nullptr;

    template<class T>
    bool loadOne(T& target, const char* name) {
        target = reinterpret_cast<T>(glfwGetProcAddress(name));
        if (!target) {
            std::fprintf(stderr, "Не найдена функция OpenGL: %s\n", name);
            return false;
        }
        return true;
    }

    bool load() {
        return
            loadOne(GenVertexArrays, "glGenVertexArrays") &&
            loadOne(BindVertexArray, "glBindVertexArray") &&
            loadOne(DeleteVertexArrays, "glDeleteVertexArrays") &&
            loadOne(GenBuffers, "glGenBuffers") &&
            loadOne(BindBuffer, "glBindBuffer") &&
            loadOne(BufferData, "glBufferData") &&
            loadOne(EnableVertexAttribArray, "glEnableVertexAttribArray") &&
            loadOne(VertexAttribPointer, "glVertexAttribPointer") &&
            loadOne(CreateShader, "glCreateShader") &&
            loadOne(ShaderSource, "glShaderSource") &&
            loadOne(CompileShader, "glCompileShader") &&
            loadOne(GetShaderiv, "glGetShaderiv") &&
            loadOne(GetShaderInfoLog, "glGetShaderInfoLog") &&
            loadOne(DeleteShader, "glDeleteShader") &&
            loadOne(CreateProgram, "glCreateProgram") &&
            loadOne(AttachShader, "glAttachShader") &&
            loadOne(LinkProgram, "glLinkProgram") &&
            loadOne(GetProgramiv, "glGetProgramiv") &&
            loadOne(GetProgramInfoLog, "glGetProgramInfoLog") &&
            loadOne(DeleteProgram, "glDeleteProgram") &&
            loadOne(UseProgram, "glUseProgram") &&
            loadOne(GetUniformLocation, "glGetUniformLocation") &&
            loadOne(UniformMatrix4fv, "glUniformMatrix4fv") &&
            loadOne(Uniform3f, "glUniform3f") &&
            loadOne(Uniform4f, "glUniform4f") &&
            loadOne(Uniform1i, "glUniform1i");
    }
};

OpenGL glapi;

GLuint compileShader(GLenum type, const char* source) {
    const GLuint shader = glapi.CreateShader(type);
    glapi.ShaderSource(shader, 1, &source, nullptr);
    glapi.CompileShader(shader);

    GLint success = 0;
    glapi.GetShaderiv(shader, GL_COMPILE_STATUS, &success);
    if (!success) {
        GLint length = 0;
        glapi.GetShaderiv(shader, GL_INFO_LOG_LENGTH, &length);
        std::string log(static_cast<std::size_t>(std::max(1, length)), '\0');
        glapi.GetShaderInfoLog(shader, length, nullptr, log.data());
        std::fprintf(stderr, "Ошибка компиляции шейдера: %s\n", log.c_str());
        glapi.DeleteShader(shader);
        return 0;
    }
    return shader;
}

GLuint createProgram(const char* vertexSource, const char* fragmentSource) {
    const GLuint vertex = compileShader(GL_VERTEX_SHADER, vertexSource);
    const GLuint fragment = compileShader(GL_FRAGMENT_SHADER, fragmentSource);
    if (!vertex || !fragment) return 0;

    const GLuint program = glapi.CreateProgram();
    glapi.AttachShader(program, vertex);
    glapi.AttachShader(program, fragment);
    glapi.LinkProgram(program);
    glapi.DeleteShader(vertex);
    glapi.DeleteShader(fragment);

    GLint success = 0;
    glapi.GetProgramiv(program, GL_LINK_STATUS, &success);
    if (!success) {
        GLint length = 0;
        glapi.GetProgramiv(program, GL_INFO_LOG_LENGTH, &length);
        std::string log(static_cast<std::size_t>(std::max(1, length)), '\0');
        glapi.GetProgramInfoLog(program, length, nullptr, log.data());
        std::fprintf(stderr, "Ошибка связывания шейдера: %s\n", log.c_str());
        glapi.DeleteProgram(program);
        return 0;
    }
    return program;
}

const char* worldVertexShader = R"GLSL(#version 330 core
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUv;
uniform mat4 uMvp;
uniform mat4 uModel;
out vec3 vNormal;
out vec2 vUv;
void main() {
    gl_Position = uMvp * vec4(aPosition, 1.0);
    vNormal = mat3(transpose(inverse(uModel))) * aNormal;
    vUv = aUv;
}
)GLSL";

const char* worldFragmentShader = R"GLSL(#version 330 core
in vec3 vNormal;
in vec2 vUv;
uniform vec3 uColor;
uniform int uUseTexture;
uniform sampler2D uTexture;
out vec4 FragColor;
void main() {
    vec3 base = uColor;
    if (uUseTexture == 1) base *= texture(uTexture, vUv).rgb;
    vec3 lightDir = normalize(vec3(-0.45, 0.85, 0.35));
    float diffuse = max(dot(normalize(vNormal), lightDir), 0.0);
    float lighting = 0.34 + diffuse * 0.66;
    FragColor = vec4(base * lighting, 1.0);
}
)GLSL";

const char* uiVertexShader = R"GLSL(#version 330 core
layout(location = 0) in vec2 aPosition;
void main() {
    gl_Position = vec4(aPosition, 0.0, 1.0);
}
)GLSL";

const char* uiFragmentShader = R"GLSL(#version 330 core
uniform vec4 uColor;
out vec4 FragColor;
void main() {
    FragColor = uColor;
}
)GLSL";

struct Vertex {
    float x, y, z;
    float nx, ny, nz;
    float u, v;
};

std::vector<float> makeCubeVertices() {
    std::vector<float> out;
    out.reserve(36 * 8);

    const std::array<glm::vec3, 8> p = {
        glm::vec3(-0.5f,-0.5f,-0.5f), glm::vec3( 0.5f,-0.5f,-0.5f),
        glm::vec3( 0.5f, 0.5f,-0.5f), glm::vec3(-0.5f, 0.5f,-0.5f),
        glm::vec3(-0.5f,-0.5f, 0.5f), glm::vec3( 0.5f,-0.5f, 0.5f),
        glm::vec3( 0.5f, 0.5f, 0.5f), glm::vec3(-0.5f, 0.5f, 0.5f)
    };

    struct Face { int a, b, c, d; glm::vec3 normal; };
    const std::array<Face, 6> faces = {{
        {0, 1, 2, 3, {0, 0,-1}}, {5, 4, 7, 6, {0, 0, 1}},
        {4, 0, 3, 7, {-1,0, 0}}, {1, 5, 6, 2, {1, 0, 0}},
        {3, 2, 6, 7, {0, 1, 0}}, {4, 5, 1, 0, {0,-1, 0}}
    }};
    const int indices[6] = {0, 1, 2, 0, 2, 3};
    const glm::vec2 uv[4] = {{0,0},{1,0},{1,1},{0,1}};

    for (const auto& face : faces) {
        const int corners[4] = {face.a, face.b, face.c, face.d};
        for (int index : indices) {
            const glm::vec3& position = p[static_cast<std::size_t>(corners[index])];
            out.insert(out.end(), {
                position.x, position.y, position.z,
                face.normal.x, face.normal.y, face.normal.z,
                uv[index].x, uv[index].y
            });
        }
    }
    return out;
}

GLuint loadOptionalTexture() {
    const std::filesystem::path path = std::filesystem::current_path() / "assets" / "floor.png";
    int width = 128;
    int height = 128;
    stbi_uc* loadedPixels = nullptr;
    std::vector<stbi_uc> generatedPixels;

    if (std::filesystem::exists(path)) {
        int channels = 0;
        loadedPixels = stbi_load(path.string().c_str(), &width, &height, &channels, 4);
        if (!loadedPixels) {
            std::fprintf(stderr, "Не удалось загрузить пользовательскую текстуру пола: %s\\n",
                         stbi_failure_reason());
        }
    }

    const stbi_uc* pixels = loadedPixels;
    if (!pixels) {
        generatedPixels.resize(static_cast<std::size_t>(width * height * 4));
        for (int y = 0; y < height; ++y) {
            for (int x = 0; x < width; ++x) {
                const int cellX = x % 32;
                const int cellY = y % 32;
                const int tile = ((x / 32) + (y / 32)) % 2;
                const int seam = (cellX < 2 || cellY < 2) ? 1 : 0;
                const int grain = ((x * 17 + y * 31 + x * y * 3) % 13) - 6;
                const int base = (tile ? 72 : 80) + grain - seam * 13;
                const std::size_t index = static_cast<std::size_t>((y * width + x) * 4);
                generatedPixels[index + 0] = static_cast<stbi_uc>(std::clamp(base, 0, 255));
                generatedPixels[index + 1] = static_cast<stbi_uc>(std::clamp(base + 7, 0, 255));
                generatedPixels[index + 2] = static_cast<stbi_uc>(std::clamp(base + 10, 0, 255));
                generatedPixels[index + 3] = 255;
            }
        }
        pixels = generatedPixels.data();
    }

    GLuint texture = 0;
    glGenTextures(1, &texture);
    glBindTexture(GL_TEXTURE_2D, texture);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_REPEAT);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_REPEAT);
    glTexImage2D(GL_TEXTURE_2D, 0, GL_RGBA, width, height, 0, GL_RGBA, GL_UNSIGNED_BYTE, pixels);
    if (loadedPixels) stbi_image_free(loadedPixels);
    return texture;
}

struct Renderer {
    GLuint worldProgram = 0;
    GLuint uiProgram = 0;
    GLuint cubeVao = 0;
    GLuint cubeVbo = 0;
    GLuint uiVao = 0;
    GLuint uiVbo = 0;
    GLuint floorTexture = 0;
    GLint worldMvp = -1;
    GLint worldModel = -1;
    GLint worldColor = -1;
    GLint worldUseTexture = -1;
    GLint uiColor = -1;
    int width = 1280;
    int height = 720;

    bool init() {
        worldProgram = createProgram(worldVertexShader, worldFragmentShader);
        uiProgram = createProgram(uiVertexShader, uiFragmentShader);
        if (!worldProgram || !uiProgram) return false;

        worldMvp = glapi.GetUniformLocation(worldProgram, "uMvp");
        worldModel = glapi.GetUniformLocation(worldProgram, "uModel");
        worldColor = glapi.GetUniformLocation(worldProgram, "uColor");
        worldUseTexture = glapi.GetUniformLocation(worldProgram, "uUseTexture");
        uiColor = glapi.GetUniformLocation(uiProgram, "uColor");

        const std::vector<float> cube = makeCubeVertices();
        glapi.GenVertexArrays(1, &cubeVao);
        glapi.GenBuffers(1, &cubeVbo);
        glapi.BindVertexArray(cubeVao);
        glapi.BindBuffer(GL_ARRAY_BUFFER, cubeVbo);
        glapi.BufferData(GL_ARRAY_BUFFER, static_cast<GLsizeiptr>(cube.size() * sizeof(float)), cube.data(), GL_STATIC_DRAW);
        glapi.EnableVertexAttribArray(0);
        glapi.VertexAttribPointer(0, 3, GL_FLOAT, GL_FALSE, 8 * sizeof(float), nullptr);
        glapi.EnableVertexAttribArray(1);
        glapi.VertexAttribPointer(1, 3, GL_FLOAT, GL_FALSE, 8 * sizeof(float), reinterpret_cast<void*>(3 * sizeof(float)));
        glapi.EnableVertexAttribArray(2);
        glapi.VertexAttribPointer(2, 2, GL_FLOAT, GL_FALSE, 8 * sizeof(float), reinterpret_cast<void*>(6 * sizeof(float)));

        glapi.GenVertexArrays(1, &uiVao);
        glapi.GenBuffers(1, &uiVbo);
        glapi.BindVertexArray(uiVao);
        glapi.BindBuffer(GL_ARRAY_BUFFER, uiVbo);
        glapi.BufferData(GL_ARRAY_BUFFER, 0, nullptr, GL_DYNAMIC_DRAW);
        glapi.EnableVertexAttribArray(0);
        glapi.VertexAttribPointer(0, 2, GL_FLOAT, GL_FALSE, 2 * sizeof(float), nullptr);

        glapi.BindVertexArray(0);
        floorTexture = loadOptionalTexture();
        return true;
    }

    void resize(int w, int h) {
        width = std::max(1, w);
        height = std::max(1, h);
        glViewport(0, 0, width, height);
    }

    void cube(const glm::mat4& viewProjection, const glm::vec3& position,
              const glm::vec3& scale, const glm::vec3& color, bool useTexture = false) {
        const glm::mat4 model = glm::translate(glm::mat4(1.0f), position) *
                                glm::scale(glm::mat4(1.0f), scale);
        const glm::mat4 mvp = viewProjection * model;
        glapi.UseProgram(worldProgram);
        glapi.UniformMatrix4fv(worldMvp, 1, GL_FALSE, glm::value_ptr(mvp));
        glapi.UniformMatrix4fv(worldModel, 1, GL_FALSE, glm::value_ptr(model));
        glapi.Uniform3f(worldColor, color.r, color.g, color.b);
        glapi.Uniform1i(worldUseTexture, useTexture && floorTexture ? 1 : 0);
        if (useTexture && floorTexture) glBindTexture(GL_TEXTURE_2D, floorTexture);
        glapi.BindVertexArray(cubeVao);
        glDrawArrays(GL_TRIANGLES, 0, 36);
    }

    void rect(float x, float y, float w, float h, const glm::vec4& color) {
        const float left = (x / static_cast<float>(width)) * 2.0f - 1.0f;
        const float right = ((x + w) / static_cast<float>(width)) * 2.0f - 1.0f;
        const float top = 1.0f - (y / static_cast<float>(height)) * 2.0f;
        const float bottom = 1.0f - ((y + h) / static_cast<float>(height)) * 2.0f;
        const float vertices[] = {
            left, top, right, top, right, bottom,
            left, top, right, bottom, left, bottom
        };
        glapi.UseProgram(uiProgram);
        glapi.Uniform4f(uiColor, color.r, color.g, color.b, color.a);
        glapi.BindVertexArray(uiVao);
        glapi.BindBuffer(GL_ARRAY_BUFFER, uiVbo);
        glapi.BufferData(GL_ARRAY_BUFFER, sizeof(vertices), vertices, GL_DYNAMIC_DRAW);
        glDrawArrays(GL_TRIANGLES, 0, 6);
    }

    void text(const std::string& value, float x, float y, float scale, const glm::vec4& color);
};

std::array<std::uint8_t, 7> glyph(char32_t c) {
    static const std::unordered_map<char32_t, std::array<std::uint8_t, 7>> font = {
        {U'А',{14,17,17,31,17,17,17}}, {U'Б',{31,16,16,30,17,17,30}},
        {U'В',{30,17,17,30,17,17,30}}, {U'Г',{31,16,16,16,16,16,16}},
        {U'Д',{14,18,18,18,18,31,17}}, {U'Е',{31,16,16,30,16,16,31}},
        {U'Ё',{10,0,31,16,30,16,31}}, {U'Ж',{21,21,21,14,21,21,21}},
        {U'З',{30,1,1,14,1,1,30}}, {U'И',{17,19,21,25,17,17,17}},
        {U'Й',{10,0,17,19,21,25,17}}, {U'К',{17,18,20,24,20,18,17}},
        {U'Л',{7,9,9,9,17,17,17}}, {U'М',{17,27,21,21,17,17,17}},
        {U'Н',{17,17,17,31,17,17,17}}, {U'О',{14,17,17,17,17,17,14}},
        {U'П',{31,17,17,17,17,17,17}}, {U'Р',{30,17,17,30,16,16,16}},
        {U'С',{15,16,16,16,16,16,15}}, {U'Т',{31,4,4,4,4,4,4}},
        {U'У',{17,17,17,15,1,17,14}}, {U'Ф',{4,14,21,21,21,14,4}},
        {U'Х',{17,17,10,4,10,17,17}}, {U'Ц',{17,17,17,17,17,31,1}},
        {U'Ч',{17,17,17,15,1,1,1}}, {U'Ш',{21,21,21,21,21,21,31}},
        {U'Щ',{21,21,21,21,21,31,1}}, {U'Ъ',{24,8,14,9,9,14,8}},
        {U'Ы',{17,17,29,19,19,29,17}}, {U'Ь',{16,16,30,17,17,30,16}},
        {U'Э',{14,17,1,7,1,17,14}}, {U'Ю',{21,21,29,17,29,21,21}},
        {U'Я',{15,17,17,15,5,9,17}},
        {U'A',{14,17,17,31,17,17,17}}, {U'B',{30,17,17,30,17,17,30}},
        {U'C',{15,16,16,16,16,16,15}}, {U'D',{30,17,17,17,17,17,30}},
        {U'E',{31,16,16,30,16,16,31}}, {U'F',{31,16,16,30,16,16,16}},
        {U'H',{17,17,17,31,17,17,17}}, {U'I',{31,4,4,4,4,4,31}},
        {U'K',{17,18,20,24,20,18,17}}, {U'L',{7,9,9,9,17,17,17}},
        {U'M',{17,27,21,21,17,17,17}}, {U'N',{17,25,25,21,19,19,17}},
        {U'O',{14,17,17,17,17,17,14}}, {U'P',{30,17,17,30,16,16,16}},
        {U'R',{30,17,17,30,20,18,17}}, {U'S',{15,16,16,14,1,1,30}},
        {U'T',{31,4,4,4,4,4,4}}, {U'U',{17,17,17,15,1,17,14}},
        {U'V',{17,17,17,17,17,10,4}}, {U'W',{17,17,17,21,21,21,10}},
        {U'Y',{17,17,10,4,4,4,4}}, {U'Z',{31,1,2,4,8,16,31}},
        {U'0',{14,17,19,21,25,17,14}}, {U'1',{4,12,4,4,4,4,14}},
        {U'2',{14,17,1,2,4,8,31}}, {U'3',{30,1,1,14,1,1,30}},
        {U'4',{2,6,10,18,31,2,2}}, {U'5',{31,16,16,30,1,1,30}},
        {U'6',{14,16,16,30,17,17,14}}, {U'7',{31,1,2,4,8,8,8}},
        {U'8',{14,17,17,14,17,17,14}}, {U'9',{14,17,17,15,1,1,14}},
        {U':',{0,4,4,0,4,4,0}}, {U'.',{0,0,0,0,0,12,12}},
        {U'-',{0,0,0,31,0,0,0}}, {U'/',{1,2,2,4,8,8,16}},
        {U'!',{4,4,4,4,4,0,4}}, {U'?',{14,17,1,2,4,0,4}},
        {U' ',{0,0,0,0,0,0,0}}, {U'+',{0,4,4,31,4,4,0}}
    };

    if (c >= U'a' && c <= U'z') c -= 32;
    const auto found = font.find(c);
    return found == font.end() ? std::array<std::uint8_t, 7>{0,0,0,0,0,0,0} : found->second;
}

std::vector<char32_t> decodeUtf8(const std::string& text) {
    std::vector<char32_t> result;
    for (std::size_t i = 0; i < text.size();) {
        const unsigned char c = static_cast<unsigned char>(text[i]);
        if (c < 0x80) {
            result.push_back(c);
            ++i;
        } else if ((c & 0xE0) == 0xC0 && i + 1 < text.size()) {
            result.push_back(((c & 0x1F) << 6) |
                             (static_cast<unsigned char>(text[i + 1]) & 0x3F));
            i += 2;
        } else if ((c & 0xF0) == 0xE0 && i + 2 < text.size()) {
            result.push_back(((c & 0x0F) << 12) |
                             ((static_cast<unsigned char>(text[i + 1]) & 0x3F) << 6) |
                             (static_cast<unsigned char>(text[i + 2]) & 0x3F));
            i += 3;
        } else if ((c & 0xF8) == 0xF0 && i + 3 < text.size()) {
            result.push_back(((c & 0x07) << 18) |
                             ((static_cast<unsigned char>(text[i + 1]) & 0x3F) << 12) |
                             ((static_cast<unsigned char>(text[i + 2]) & 0x3F) << 6) |
                             (static_cast<unsigned char>(text[i + 3]) & 0x3F));
            i += 4;
        } else {
            result.push_back(U' ');
            ++i;
        }
    }
    return result;
}

void Renderer::text(const std::string& value, float x, float y, float scale, const glm::vec4& color) {
    std::vector<float> vertices;
    const auto codepoints = decodeUtf8(value);
    float cursor = x;

    auto addPixel = [&](float px, float py) {
        const float left = (px / static_cast<float>(width)) * 2.0f - 1.0f;
        const float right = ((px + scale) / static_cast<float>(width)) * 2.0f - 1.0f;
        const float top = 1.0f - (py / static_cast<float>(height)) * 2.0f;
        const float bottom = 1.0f - ((py + scale) / static_cast<float>(height)) * 2.0f;
        vertices.insert(vertices.end(), {left,top,right,top,right,bottom,left,top,right,bottom,left,bottom});
    };

    for (char32_t c : codepoints) {
        const auto rows = glyph(c);
        for (int row = 0; row < 7; ++row) {
            for (int col = 0; col < 5; ++col) {
                if (rows[static_cast<std::size_t>(row)] & (1u << (4 - col))) {
                    addPixel(cursor + static_cast<float>(col) * scale,
                             y + static_cast<float>(row) * scale);
                }
            }
        }
        cursor += 6.0f * scale;
    }

    if (vertices.empty()) return;
    glapi.UseProgram(uiProgram);
    glapi.Uniform4f(uiColor, color.r, color.g, color.b, color.a);
    glapi.BindVertexArray(uiVao);
    glapi.BindBuffer(GL_ARRAY_BUFFER, uiVbo);
    glapi.BufferData(GL_ARRAY_BUFFER, static_cast<GLsizeiptr>(vertices.size() * sizeof(float)),
                     vertices.data(), GL_DYNAMIC_DRAW);
    glDrawArrays(GL_TRIANGLES, 0, static_cast<GLsizei>(vertices.size() / 2));
}

struct Box {
    glm::vec3 position;
    glm::vec3 size;
    glm::vec3 color;
    bool floorTexture = false;
};

struct Aabb {
    glm::vec2 minimum;
    glm::vec2 maximum;
};

struct Bot {
    glm::vec3 position{0.0f};
    glm::vec3 spawn{0.0f};
    float attackCooldown = 1.0f;
    float respawnAt = 0.0f;
    float wanderPhase = 0.0f;
    bool active = true;
};

#pragma pack(push, 1)
struct LanPacket {
    std::uint32_t magic;
    std::uint32_t id;
    std::uint32_t target;
    std::uint32_t eventId;
    float x;
    float z;
    float yaw;
    std::int32_t score;
    std::int32_t team;
};
#pragma pack(pop)

struct Peer {
    std::uint32_t id = 0;
    glm::vec3 position{0.0f};
    float yaw = 0.0f;
    int score = 0;
    int team = 0;
    double lastSeen = 0.0;
    std::uint32_t lastEvent = 0;
};

class LanNetwork {
public:
    bool start() {
        if (started) return true;
        if (WSAStartup(MAKEWORD(2, 2), &data) != 0) return false;
        socketHandle = socket(AF_INET, SOCK_DGRAM, IPPROTO_UDP);
        if (socketHandle == INVALID_SOCKET) return false;

        BOOL enabled = TRUE;
        setsockopt(socketHandle, SOL_SOCKET, SO_BROADCAST,
                   reinterpret_cast<const char*>(&enabled), sizeof(enabled));
        setsockopt(socketHandle, SOL_SOCKET, SO_REUSEADDR,
                   reinterpret_cast<const char*>(&enabled), sizeof(enabled));

        sockaddr_in local{};
        local.sin_family = AF_INET;
        local.sin_port = htons(27660);
        local.sin_addr.s_addr = htonl(INADDR_ANY);
        if (bind(socketHandle, reinterpret_cast<sockaddr*>(&local), sizeof(local)) == SOCKET_ERROR) {
            closesocket(socketHandle);
            socketHandle = INVALID_SOCKET;
            return false;
        }

        u_long nonBlocking = 1;
        ioctlsocket(socketHandle, FIONBIO, &nonBlocking);
        const auto ticks = std::chrono::steady_clock::now().time_since_epoch().count();
        playerId = static_cast<std::uint32_t>((ticks ^ (ticks >> 32)) & 0xFFFFFFFFu);
        if (playerId == 0) playerId = 1;
        started = true;
        return true;
    }

    ~LanNetwork() {
        if (socketHandle != INVALID_SOCKET) closesocket(socketHandle);
        if (started) WSACleanup();
    }

    void sendState(const glm::vec3& position, float yaw, int score, double now) {
        if (!started || socketHandle == INVALID_SOCKET || now - lastSend < 0.08) return;
        lastSend = now;

        LanPacket packet{};
        packet.magic = 0x50554C53;
        packet.id = playerId;
        packet.target = eventFrames > 0 ? eventTarget : 0;
        packet.eventId = eventCounter;
        packet.x = position.x;
        packet.z = position.z;
        packet.yaw = yaw;
        packet.score = score;
        packet.team = team();

        sockaddr_in broadcast{};
        broadcast.sin_family = AF_INET;
        broadcast.sin_port = htons(27660);
        broadcast.sin_addr.s_addr = INADDR_BROADCAST;
        sendto(socketHandle, reinterpret_cast<const char*>(&packet), sizeof(packet), 0,
               reinterpret_cast<sockaddr*>(&broadcast), sizeof(broadcast));
        if (eventFrames > 0) --eventFrames;
        if (eventFrames <= 0) eventTarget = 0;
    }

    bool receive(double now) {
        if (!started || socketHandle == INVALID_SOCKET) return false;
        bool wasTagged = false;
        LanPacket packet{};
        sockaddr_in from{};
        int fromLength = sizeof(from);

        while (true) {
            const int received = recvfrom(socketHandle, reinterpret_cast<char*>(&packet),
                                           sizeof(packet), 0,
                                           reinterpret_cast<sockaddr*>(&from), &fromLength);
            if (received == SOCKET_ERROR) break;
            if (received != static_cast<int>(sizeof(packet)) ||
                packet.magic != 0x50554C53 || packet.id == playerId) continue;

            Peer& peer = peers[packet.id];
            peer.id = packet.id;
            peer.position = {packet.x, 0.0f, packet.z};
            peer.yaw = packet.yaw;
            peer.score = packet.score;
            peer.team = packet.team;
            peer.lastSeen = now;

            if (packet.target == playerId && packet.eventId != 0 &&
                packet.eventId != peer.lastEvent) {
                peer.lastEvent = packet.eventId;
                wasTagged = true;
            }
        }

        for (auto it = peers.begin(); it != peers.end();) {
            if (now - it->second.lastSeen > 5.0) it = peers.erase(it);
            else ++it;
        }
        return wasTagged;
    }

    void tag(std::uint32_t targetId) {
        if (!started || targetId == 0) return;
        eventTarget = targetId;
        ++eventCounter;
        if (eventCounter == 0) ++eventCounter;
        eventFrames = 3;
    }

    std::vector<Peer> getPeers() const {
        std::vector<Peer> result;
        result.reserve(peers.size());
        for (const auto& item : peers) result.push_back(item.second);
        return result;
    }

    std::uint32_t id() const { return playerId; }
    int team() const { return static_cast<int>(playerId & 1u); }
    bool available() const { return started; }

private:
    WSADATA data{};
    SOCKET socketHandle = INVALID_SOCKET;
    std::uint32_t playerId = 0;
    std::uint32_t eventTarget = 0;
    std::uint32_t eventCounter = 0;
    int eventFrames = 0;
    bool started = false;
    double lastSend = 0.0;
    std::unordered_map<std::uint32_t, Peer> peers;
};

enum class GameState { Menu, Playing, Paused, Result };

struct Game {
    GLFWwindow* window = nullptr;
    Renderer renderer;
    GameState state = GameState::Menu;
    LanNetwork network;

    std::vector<Box> boxes;
    std::vector<Aabb> colliders;
    std::vector<Bot> bots;
    std::vector<Peer> peers;

    glm::vec3 playerPosition{0.0f, 0.0f, 13.0f};
    float yaw = 0.0f;
    float pitch = 0.0f;
    float verticalVelocity = 0.0f;
    float recoil = 0.0f;
    float reloadTimer = 0.0f;
    float shotCooldown = 0.0f;
    float hitFlash = 0.0f;
    float matchTime = 180.0f;
    float enemyAttackCooldown = 0.0f;
    int shield = 100;
    int ammunition = 8;
    int score = 0;
    int enemyScore = 0;
    int magazineSize = 8;
    int localTeam = 0;
    bool onGround = true;
    bool firstMouse = true;
    bool leftMouseWasDown = false;
    bool reloadWasDown = false;
    bool enterWasDown = false;
    bool escapeWasDown = false;
    bool networkNoticeShown = false;
    double lastFrame = 0.0;
    double gameClock = 0.0;
    double lastLanSend = 0.0;
    double fpsTimer = 0.0;
    int fpsFrames = 0;
    int fps = 0;

    static void mouseCallback(GLFWwindow* window, double x, double y) {
        auto* game = static_cast<Game*>(glfwGetWindowUserPointer(window));
        if (!game || game->state != GameState::Playing) return;
        if (game->firstMouse) {
            game->firstMouse = false;
            game->lastMouseX = x;
            game->lastMouseY = y;
            return;
        }
        const float dx = static_cast<float>(x - game->lastMouseX);
        const float dy = static_cast<float>(y - game->lastMouseY);
        game->lastMouseX = x;
        game->lastMouseY = y;
        game->yaw += dx * 0.0022f;
        game->pitch -= dy * 0.0022f;
        game->pitch = std::clamp(game->pitch, -1.45f, 1.45f);
    }

    double lastMouseX = 0.0;
    double lastMouseY = 0.0;

    void addBox(const glm::vec3& position, const glm::vec3& size, const glm::vec3& color,
                bool collision = true, bool floorTexture = false) {
        boxes.push_back({position, size, color, floorTexture});
        if (collision) {
            const float halfX = size.x * 0.5f;
            const float halfZ = size.z * 0.5f;
            colliders.push_back({{position.x - halfX, position.z - halfZ},
                                 {position.x + halfX, position.z + halfZ}});
        }
    }

    void buildArena() {
        boxes.clear();
        colliders.clear();

        addBox({0.0f, -0.3f, 0.0f}, {42.0f, 0.6f, 42.0f},
               {0.24f, 0.29f, 0.31f}, false, true);

        const glm::vec3 wall{0.18f, 0.24f, 0.26f};
        const glm::vec3 trim{0.35f, 0.46f, 0.40f};
        addBox({0, 2.0f, -21.0f}, {42, 4, 1}, wall);
        addBox({0, 2.0f, 21.0f}, {42, 4, 1}, wall);
        addBox({-21.0f, 2.0f, 0}, {1, 4, 42}, wall);
        addBox({21.0f, 2.0f, 0}, {1, 4, 42}, wall);

        addBox({-9.0f, 1.0f, -7.0f}, {3.0f, 2.0f, 5.0f}, {0.29f,0.34f,0.32f});
        addBox({9.0f, 1.0f, -7.0f}, {3.0f, 2.0f, 5.0f}, {0.29f,0.34f,0.32f});
        addBox({-9.0f, 1.0f, 7.0f}, {5.0f, 2.0f, 2.5f}, {0.23f,0.29f,0.31f});
        addBox({9.0f, 1.0f, 7.0f}, {5.0f, 2.0f, 2.5f}, {0.23f,0.29f,0.31f});
        addBox({0.0f, 1.0f, -14.0f}, {7.0f, 2.0f, 2.0f}, {0.31f,0.36f,0.33f});
        addBox({0.0f, 1.0f, 1.0f}, {3.0f, 2.0f, 3.0f}, {0.31f,0.36f,0.33f});
        addBox({-15.0f, 1.0f, 0.0f}, {2.0f, 2.0f, 7.0f}, trim);
        addBox({15.0f, 1.0f, 0.0f}, {2.0f, 2.0f, 7.0f}, trim);
        addBox({-5.0f, 1.0f, 14.0f}, {2.5f, 2.0f, 2.5f}, {0.34f,0.38f,0.34f});
        addBox({6.0f, 1.0f, 14.0f}, {2.5f, 2.0f, 2.5f}, {0.34f,0.38f,0.34f});
        addBox({-14.0f, 1.0f, -15.0f}, {3.0f, 2.0f, 2.0f}, {0.25f,0.31f,0.32f});
        addBox({14.0f, 1.0f, -15.0f}, {3.0f, 2.0f, 2.0f}, {0.25f,0.31f,0.32f});

        for (int i = 0; i < 7; ++i) {
            addBox({-18.0f + i * 6.0f, 2.05f, -19.0f}, {0.25f, 4.1f, 0.25f},
                   {0.48f,0.68f,0.43f}, false);
        }
    }

    bool collides(const glm::vec3& position) const {
        constexpr float radius = 0.34f;
        if (position.x < -19.8f || position.x > 19.8f ||
            position.z < -19.8f || position.z > 19.8f) return true;

        for (const auto& box : colliders) {
            if (position.x + radius > box.minimum.x &&
                position.x - radius < box.maximum.x &&
                position.z + radius > box.minimum.y &&
                position.z - radius < box.maximum.y) return true;
        }
        return false;
    }

    glm::vec3 forward() const {
        const float cp = std::cos(pitch + recoil);
        return glm::normalize(glm::vec3(std::sin(yaw) * cp,
                                        std::sin(pitch + recoil),
                                        -std::cos(yaw) * cp));
    }

    void resetMatch() {
        playerPosition = {0.0f, 0.0f, 13.0f};
        yaw = 0.0f;
        pitch = 0.0f;
        verticalVelocity = 0.0f;
        shield = 100;
        ammunition = magazineSize;
        reloadTimer = 0.0f;
        shotCooldown = 0.0f;
        recoil = 0.0f;
        score = 0;
        enemyScore = 0;
        matchTime = 180.0f;
        gameClock = 0.0;
        bots.clear();

        const std::array<glm::vec3, 5> spawns = {{
            {-13.0f,0.0f,-11.0f}, {13.0f,0.0f,-11.0f},
            {-3.0f,0.0f,-16.0f}, {4.0f,0.0f,5.0f},
            {15.0f,0.0f,11.0f}
        }};
        for (const auto& spawn : spawns) {
            Bot bot;
            bot.position = spawn;
            bot.spawn = spawn;
            bot.wanderPhase = static_cast<float>(bots.size()) * 1.7f;
            bots.push_back(bot);
        }

        network.start();
        localTeam = network.team();
        peers.clear();
        firstMouse = true;
        leftMouseWasDown = false;
        reloadWasDown = false;
        glfwSetInputMode(window, GLFW_CURSOR, GLFW_CURSOR_DISABLED);
        state = GameState::Playing;
    }

    bool raySphere(const glm::vec3& origin, const glm::vec3& direction,
                   const glm::vec3& center, float radius, float& distance) const {
        const glm::vec3 offset = origin - center;
        const float b = glm::dot(offset, direction);
        const float c = glm::dot(offset, offset) - radius * radius;
        const float discriminant = b * b - c;
        if (discriminant < 0.0f) return false;
        const float t = -b - std::sqrt(discriminant);
        if (t < 0.0f || t > 35.0f) return false;
        distance = t;
        return true;
    }

    void firePulse() {
        if (ammunition <= 0 || reloadTimer > 0.0f || shotCooldown > 0.0f) return;
        --ammunition;
        shotCooldown = 0.22f;
        recoil = std::min(0.10f, recoil + 0.035f);
        hitFlash = 0.12f;

        const glm::vec3 origin = playerPosition + glm::vec3(0, 1.62f, 0);
        const glm::vec3 direction = forward();
        float nearest = 1000.0f;
        int targetBot = -1;
        std::uint32_t targetPeer = 0;

        for (std::size_t i = 0; i < bots.size(); ++i) {
            if (!bots[i].active) continue;
            float distance = 0.0f;
            if (raySphere(origin, direction, bots[i].position + glm::vec3(0,0.95f,0),
                          0.72f, distance) && distance < nearest) {
                nearest = distance;
                targetBot = static_cast<int>(i);
                targetPeer = 0;
            }
        }

        for (const auto& peer : peers) {
            float distance = 0.0f;
            if (raySphere(origin, direction, peer.position + glm::vec3(0,0.95f,0),
                          0.72f, distance) && distance < nearest) {
                nearest = distance;
                targetBot = -1;
                targetPeer = peer.id;
            }
        }

        if (targetBot >= 0) {
            bots[static_cast<std::size_t>(targetBot)].active = false;
            bots[static_cast<std::size_t>(targetBot)].respawnAt = static_cast<float>(gameClock + 3.0);
            ++score;
        } else if (targetPeer != 0) {
            network.tag(targetPeer);
            ++score;
        }
    }

    void updateBots(float dt) {
        for (auto& bot : bots) {
            if (!bot.active) {
                if (gameClock >= bot.respawnAt) {
                    bot.active = true;
                    bot.position = bot.spawn;
                    bot.attackCooldown = 1.0f;
                }
                continue;
            }

            bot.attackCooldown = std::max(0.0f, bot.attackCooldown - dt);
            const glm::vec3 delta = playerPosition - bot.position;
            const float distance = glm::length(glm::vec2(delta.x, delta.z));

            if (distance > 1.8f && distance < 30.0f) {
                glm::vec3 direction(delta.x, 0.0f, delta.z);
                if (glm::length(direction) > 0.001f) direction = glm::normalize(direction);
                const glm::vec3 move = direction * (1.7f * dt);
                glm::vec3 candidate = bot.position;
                candidate.x += move.x;
                if (!collides(candidate)) bot.position.x = candidate.x;
                candidate = bot.position;
                candidate.z += move.z;
                if (!collides(candidate)) bot.position.z = candidate.z;
            } else if (distance >= 30.0f) {
                bot.wanderPhase += dt * 0.6f;
                const glm::vec3 move(std::sin(bot.wanderPhase) * dt,
                                     0.0f, std::cos(bot.wanderPhase) * dt);
                glm::vec3 candidate = bot.position + move;
                if (!collides(candidate)) bot.position = candidate;
            } else if (bot.attackCooldown <= 0.0f) {
                shield = std::max(0, shield - 12);
                bot.attackCooldown = 1.2f;
                hitFlash = 0.24f;
                if (shield == 0) {
                    ++enemyScore;
                    shield = 100;
                    playerPosition = {0.0f, 0.0f, 13.0f};
                }
            }
        }
    }

    void update(float dt) {
        fpsFrames++;
        fpsTimer += dt;
        if (fpsTimer >= 0.5f) {
            fps = static_cast<int>(fpsFrames / fpsTimer);
            fpsFrames = 0;
            fpsTimer = 0.0f;
        }

        if (state != GameState::Playing) {
            const bool enterDown = glfwGetKey(window, GLFW_KEY_ENTER) == GLFW_PRESS;
            if (enterDown && !enterWasDown) {
                if (state == GameState::Menu || state == GameState::Result) resetMatch();
                else if (state == GameState::Paused) {
                    state = GameState::Playing;
                    firstMouse = true;
                    glfwSetInputMode(window, GLFW_CURSOR, GLFW_CURSOR_DISABLED);
                }
            }
            enterWasDown = enterDown;

            const bool escapeDown = glfwGetKey(window, GLFW_KEY_ESCAPE) == GLFW_PRESS;
            if (escapeDown && !escapeWasDown && state == GameState::Paused) {
                state = GameState::Menu;
            }
            escapeWasDown = escapeDown;
            return;
        }

        gameClock += dt;
        matchTime = std::max(0.0f, matchTime - dt);
        shotCooldown = std::max(0.0f, shotCooldown - dt);
        hitFlash = std::max(0.0f, hitFlash - dt);
        recoil = std::max(0.0f, recoil - dt * 0.20f);

        if (reloadTimer > 0.0f) {
            reloadTimer -= dt;
            if (reloadTimer <= 0.0f) {
                reloadTimer = 0.0f;
                ammunition = magazineSize;
            }
        }

        const bool escapeDown = glfwGetKey(window, GLFW_KEY_ESCAPE) == GLFW_PRESS;
        if (escapeDown && !escapeWasDown) {
            state = GameState::Paused;
            glfwSetInputMode(window, GLFW_CURSOR, GLFW_CURSOR_NORMAL);
        }
        escapeWasDown = escapeDown;

        if (glfwGetKey(window, GLFW_KEY_W) == GLFW_PRESS ||
            glfwGetKey(window, GLFW_KEY_UP) == GLFW_PRESS) {
            const glm::vec3 f(std::sin(yaw), 0, -std::cos(yaw));
            movePlayer(f, dt);
        }
        if (glfwGetKey(window, GLFW_KEY_S) == GLFW_PRESS ||
            glfwGetKey(window, GLFW_KEY_DOWN) == GLFW_PRESS) {
            const glm::vec3 f(-std::sin(yaw), 0, std::cos(yaw));
            movePlayer(f, dt);
        }
        if (glfwGetKey(window, GLFW_KEY_A) == GLFW_PRESS) {
            const glm::vec3 f(-std::cos(yaw), 0, -std::sin(yaw));
            movePlayer(f, dt);
        }
        if (glfwGetKey(window, GLFW_KEY_D) == GLFW_PRESS) {
            const glm::vec3 f(std::cos(yaw), 0, std::sin(yaw));
            movePlayer(f, dt);
        }

        if (glfwGetKey(window, GLFW_KEY_SPACE) == GLFW_PRESS && onGround) {
            verticalVelocity = 5.2f;
            onGround = false;
        }
        verticalVelocity -= 14.0f * dt;
        playerPosition.y += verticalVelocity * dt;
        if (playerPosition.y <= 0.0f) {
            playerPosition.y = 0.0f;
            verticalVelocity = 0.0f;
            onGround = true;
        }

        const bool reloadDown = glfwGetKey(window, GLFW_KEY_R) == GLFW_PRESS;
        if (reloadDown && !reloadWasDown && ammunition < magazineSize && reloadTimer <= 0.0f) {
            reloadTimer = 1.15f;
        }
        reloadWasDown = reloadDown;

        const bool mouseDown = glfwGetMouseButton(window, GLFW_MOUSE_BUTTON_LEFT) == GLFW_PRESS;
        if (mouseDown && !leftMouseWasDown) firePulse();
        leftMouseWasDown = mouseDown;

        updateBots(dt);

        if (network.receive(gameClock)) {
            shield = std::max(0, shield - 20);
            hitFlash = 0.22f;
            if (shield == 0) {
                ++enemyScore;
                shield = 100;
                playerPosition = {0.0f, 0.0f, 13.0f};
            }
        }
        peers = network.getPeers();
        network.sendState(playerPosition, yaw, score, gameClock);

        if (score >= 6 || matchTime <= 0.0f || enemyScore >= 6) {
            state = GameState::Result;
            glfwSetInputMode(window, GLFW_CURSOR, GLFW_CURSOR_NORMAL);
        }
    }

    void movePlayer(const glm::vec3& direction, float dt) {
        const float speed = glfwGetKey(window, GLFW_KEY_LEFT_SHIFT) == GLFW_PRESS ? 7.3f : 4.8f;
        const glm::vec3 move = direction * speed * dt;
        glm::vec3 candidate = playerPosition;
        candidate.x += move.x;
        if (!collides(candidate)) playerPosition.x = candidate.x;
        candidate = playerPosition;
        candidate.z += move.z;
        if (!collides(candidate)) playerPosition.z = candidate.z;
    }

    void renderWorld() {
        const int width = renderer.width;
        const int height = renderer.height;
        const float aspect = static_cast<float>(width) / static_cast<float>(height);
        const glm::vec3 cameraPosition = playerPosition + glm::vec3(0, 1.62f, 0);
        const glm::vec3 direction = forward();
        const glm::mat4 projection = glm::perspective(glm::radians(82.0f), aspect, 0.1f, 100.0f);
        const glm::mat4 view = glm::lookAt(cameraPosition, cameraPosition + direction,
                                           glm::vec3(0,1,0));
        const glm::mat4 viewProjection = projection * view;

        for (const auto& box : boxes) {
            renderer.cube(viewProjection, box.position, box.size, box.color, box.floorTexture);
        }

        for (const auto& bot : bots) {
            if (!bot.active) continue;
            const glm::vec3 botColor = localTeam == 0
                ? glm::vec3(0.95f,0.49f,0.25f) : glm::vec3(0.23f,0.72f,0.95f);
            renderer.cube(viewProjection, bot.position + glm::vec3(0,0.85f,0),
                          {0.72f,1.35f,0.72f}, botColor);
            renderer.cube(viewProjection, bot.position + glm::vec3(0,1.62f,0),
                          {0.48f,0.42f,0.48f}, {0.75f,0.81f,0.78f});
        }

        for (const auto& peer : peers) {
            const glm::vec3 peerColor = peer.team == 0
                ? glm::vec3(0.23f,0.72f,0.95f) : glm::vec3(0.95f,0.49f,0.25f);
            renderer.cube(viewProjection, peer.position + glm::vec3(0,0.88f,0),
                          {0.72f,1.5f,0.72f}, peerColor);
        }
    }

    void renderHud() {
        const float w = static_cast<float>(renderer.width);
        const float h = static_cast<float>(renderer.height);
        const glm::vec4 panel{0.02f,0.04f,0.05f,0.78f};
        const glm::vec4 white{0.91f,0.96f,0.94f,1.0f};
        const glm::vec4 cyan{0.25f,0.78f,0.96f,1.0f};
        const glm::vec4 orange{1.0f,0.52f,0.30f,1.0f};

        renderer.rect(w * 0.5f - 155, 18, 310, 54, panel);
        renderer.text("КТ", w * 0.5f - 126, 35, 3.0f, cyan);
        renderer.text(std::to_string(score), w * 0.5f - 85, 35, 3.0f, white);
        renderer.text(":", w * 0.5f - 9, 35, 3.0f, white);
        renderer.text(std::to_string(enemyScore), w * 0.5f + 25, 35, 3.0f, white);
        renderer.text("Т", w * 0.5f + 83, 35, 3.0f, orange);

        const int totalSeconds = static_cast<int>(matchTime);
        const std::string timeText = std::to_string(totalSeconds / 60) + ":" +
            (totalSeconds % 60 < 10 ? "0" : "") + std::to_string(totalSeconds % 60);
        renderer.rect(w * 0.5f - 46, 82, 92, 28, panel);
        renderer.text(timeText, w * 0.5f - 26, 91, 2.0f, white);

        renderer.rect(18, h - 82, 190, 62, panel);
        renderer.text("ЩИТ", 32, h - 68, 2.0f, white);
        renderer.rect(32, h - 43, 150, 9, {0.10f,0.15f,0.16f,1.0f});
        const float shieldWidth = 150.0f * static_cast<float>(shield) / 100.0f;
        renderer.rect(32, h - 43, shieldWidth, 9,
                      shield > 30 ? cyan : glm::vec4(1.0f,0.35f,0.25f,1.0f));

        renderer.rect(w - 210, h - 82, 192, 62, panel);
        renderer.text("ЗАРЯД", w - 194, h - 68, 2.0f, white);
        renderer.text(std::to_string(ammunition) + "/8", w - 194, h - 39, 3.0f,
                      reloadTimer > 0.0f ? orange : white);

        renderer.rect(w * 0.5f - 95, h - 43, 190, 25, panel);
        renderer.text("ОЧКИ " + std::to_string(score), w * 0.5f - 75, h - 35, 2.0f, white);

        const glm::vec4 crosshair = hitFlash > 0.0f ? orange : white;
        const float spread = 7.0f + hitFlash * 26.0f;
        renderer.rect(w * 0.5f - 1.0f, h * 0.5f - spread - 5, 2, 10, crosshair);
        renderer.rect(w * 0.5f - 1.0f, h * 0.5f + spread - 5, 2, 10, crosshair);
        renderer.rect(w * 0.5f - spread - 5, h * 0.5f - 1.0f, 10, 2, crosshair);
        renderer.rect(w * 0.5f + spread - 5, h * 0.5f - 1.0f, 10, 2, crosshair);

        const std::string teamText = localTeam == 0 ? "КОМАНДА КТ" : "КОМАНДА Т";
        renderer.text(teamText, 22, 24, 2.0f, localTeam == 0 ? cyan : orange);
        renderer.text("ИГРОКОВ В СЕТИ: " + std::to_string(peers.size()),
                      22, 48, 1.5f, white);
        if (reloadTimer > 0.0f) {
            renderer.rect(w * 0.5f - 95, h * 0.5f + 35, 190, 28, panel);
            renderer.text("ПЕРЕЗАРЯДКА", w * 0.5f - 76, h * 0.5f + 43, 2.0f, orange);
        }
        if (fps > 0) renderer.text("FPS " + std::to_string(fps), w - 105, 24, 1.5f, white);
    }

    void renderMenu(const std::string& title, const std::string& subtitle,
                    const std::string& hint) {
        const float w = static_cast<float>(renderer.width);
        const float h = static_cast<float>(renderer.height);
        renderer.rect(0, 0, w, h, {0.015f,0.025f,0.035f,0.78f});
        renderer.rect(w * 0.5f - 280, h * 0.5f - 190, 560, 380,
                      {0.025f,0.05f,0.06f,0.94f});
        renderer.rect(w * 0.5f - 280, h * 0.5f - 190, 560, 4,
                      {0.35f,0.82f,0.58f,1.0f});

        renderer.text(title, w * 0.5f - 210, h * 0.5f - 125, 4.0f,
                      {0.72f,0.95f,0.82f,1.0f});
        renderer.text(subtitle, w * 0.5f - 205, h * 0.5f - 64, 2.0f,
                      {0.75f,0.83f,0.82f,1.0f});
        renderer.rect(w * 0.5f - 160, h * 0.5f + 5, 320, 52,
                      {0.20f,0.58f,0.43f,1.0f});
        renderer.text("НАЖМИ ВВОД", w * 0.5f - 95, h * 0.5f + 22, 3.0f,
                      {0.02f,0.08f,0.07f,1.0f});
        renderer.text(hint, w * 0.5f - 210, h * 0.5f + 95, 1.6f,
                      {0.68f,0.76f,0.74f,1.0f});
        renderer.text("WASD - ХОДЬБА   МЫШЬ - ОБЗОР", w * 0.5f - 205,
                      h * 0.5f + 126, 1.5f, {0.57f,0.69f,0.66f,1.0f});
        renderer.text("ЛКМ - ИМПУЛЬС   R - ЗАРЯД", w * 0.5f - 205,
                      h * 0.5f + 151, 1.5f, {0.57f,0.69f,0.66f,1.0f});
    }

    void render() {
        glClearColor(0.025f, 0.045f, 0.055f, 1.0f);
        glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
        renderWorld();

        if (state == GameState::Playing) {
            renderHud();
        } else if (state == GameState::Menu) {
            renderMenu("PROJECT STRIKE", "КОМАНДНАЯ АРЕНА  •  КТ ПРОТИВ Т",
                       "ОТМЕЧАЙ ЦЕЛИ И ЗАРАБАТЫВАЙ ОЧКИ");
        } else if (state == GameState::Paused) {
            renderMenu("ПАУЗА", "МАТЧ ПРИОСТАНОВЛЕН",
                       "НАЖМИ ВВОД, ЧТОБЫ ПРОДОЛЖИТЬ");
        } else if (state == GameState::Result) {
            const bool won = score >= 6 || score > enemyScore;
            renderMenu(won ? "ПОБЕДА" : "МАТЧ ОКОНЧЕН",
                       "ТВОЙ СЧЁТ: " + std::to_string(score) +
                       "   СЕТЬ: " + std::to_string(peers.size()),
                       "НАЖМИ ВВОД, ЧТОБЫ СЫГРАТЬ ЕЩЁ");
        }
    }

    bool init() {
        if (!glfwInit()) return false;
        glfwWindowHint(GLFW_CONTEXT_VERSION_MAJOR, 3);
        glfwWindowHint(GLFW_CONTEXT_VERSION_MINOR, 3);
        glfwWindowHint(GLFW_OPENGL_PROFILE, GLFW_OPENGL_CORE_PROFILE);
        glfwWindowHint(GLFW_RESIZABLE, GLFW_TRUE);

        window = glfwCreateWindow(1280, 720, "PROJECT STRIKE — тактическая арена", nullptr, nullptr);
        if (!window) {
            glfwTerminate();
            return false;
        }
        glfwMakeContextCurrent(window);
        glfwSwapInterval(1);

        if (!glapi.load()) return false;
        if (!renderer.init()) return false;

        int width = 0, height = 0;
        glfwGetFramebufferSize(window, &width, &height);
        renderer.resize(width, height);

        glEnable(GL_DEPTH_TEST);
        glDepthFunc(GL_LEQUAL);
        glEnable(GL_CULL_FACE);
        glEnable(GL_BLEND);
        glBlendFunc(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA);

        glfwSetWindowUserPointer(window, this);
        glfwSetCursorPosCallback(window, mouseCallback);
        glfwSetInputMode(window, GLFW_CURSOR, GLFW_CURSOR_NORMAL);
        buildArena();
        return true;
    }

    int run() {
        if (!init()) {
            MessageBoxW(nullptr, L"Не удалось создать окно OpenGL 3.3. Проверьте драйвер видеокарты.",
                        L"PROJECT STRIKE", MB_ICONERROR | MB_OK);
            if (window) glfwDestroyWindow(window);
            glfwTerminate();
            return 1;
        }

        while (!glfwWindowShouldClose(window)) {
            const double now = glfwGetTime();
            const float dt = static_cast<float>(std::clamp(now - lastFrame, 0.0, 0.05));
            lastFrame = now;

            int width = 0, height = 0;
            glfwGetFramebufferSize(window, &width, &height);
            renderer.resize(width, height);

            update(dt);
            render();
            glfwSwapBuffers(window);
            glfwPollEvents();
        }

        glfwSetInputMode(window, GLFW_CURSOR, GLFW_CURSOR_NORMAL);
        glapi.DeleteProgram(renderer.worldProgram);
        glapi.DeleteProgram(renderer.uiProgram);
        glapi.DeleteVertexArrays(1, &renderer.cubeVao);
        glapi.DeleteVertexArrays(1, &renderer.uiVao);
        if (renderer.floorTexture) glDeleteTextures(1, &renderer.floorTexture);
        glfwDestroyWindow(window);
        glfwTerminate();
        return 0;
    }
};

int WINAPI WinMain(HINSTANCE, HINSTANCE, LPSTR, int) {
    Game game;
    return game.run();
}
