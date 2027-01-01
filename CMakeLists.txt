cmake_minimum_required(VERSION 3.24)
project(PulseArena VERSION 1.0.0 LANGUAGES CXX)

include(FetchContent)
set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)
set(BUILD_SHARED_LIBS OFF CACHE BOOL "" FORCE)
set(GLFW_BUILD_DOCS OFF CACHE BOOL "" FORCE)
set(GLFW_BUILD_TESTS OFF CACHE BOOL "" FORCE)
set(GLFW_BUILD_EXAMPLES OFF CACHE BOOL "" FORCE)
set(GLFW_INSTALL OFF CACHE BOOL "" FORCE)
set(GLM_BUILD_TESTS OFF CACHE BOOL "" FORCE)
set(GLM_BUILD_LIBRARY OFF CACHE BOOL "" FORCE)

if(MSVC)
  set(CMAKE_MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>")
endif()

FetchContent_Declare(glfw
  GIT_REPOSITORY https://github.com/glfw/glfw.git
  GIT_TAG 3.4
  GIT_SHALLOW TRUE
)
FetchContent_Declare(glm
  GIT_REPOSITORY https://github.com/g-truc/glm.git
  GIT_TAG 1.0.1
  GIT_SHALLOW TRUE
)
FetchContent_Declare(stb
  GIT_REPOSITORY https://github.com/nothings/stb.git
  GIT_TAG master
  GIT_SHALLOW TRUE
)
FetchContent_MakeAvailable(glfw glm stb)

add_executable(PulseArena WIN32 src/main.cpp)
target_include_directories(PulseArena PRIVATE ${stb_SOURCE_DIR})
target_link_libraries(PulseArena PRIVATE glfw glm::glm opengl32 ws2_32)
target_compile_definitions(PulseArena PRIVATE GLFW_INCLUDE_NONE)
if(MSVC)
  target_compile_options(PulseArena PRIVATE /W4 /permissive- /EHsc)
else()
  target_compile_options(PulseArena PRIVATE -Wall -Wextra -Wpedantic)
endif()
set_target_properties(PulseArena PROPERTIES
  OUTPUT_NAME "PulseArena"
  RUNTIME_OUTPUT_DIRECTORY "${CMAKE_BINARY_DIR}/bin"
)
