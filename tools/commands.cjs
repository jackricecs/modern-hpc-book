module.exports={
  zig:['PowerShell，需将 Zig 加入 PATH','zig c++ -std=c++20 -Wall -Wextra -O2 examples/adder.cpp -o adder.exe\n.\\adder.exe\n.\\adder.exe 4294967295 1'],
  msvc:['Visual Studio x64 开发者 PowerShell','cl /std:c++20 /EHsc /O2 /W4 examples\\adder.cpp /Fe:adder.exe\n.\\adder.exe\n.\\adder.exe 4294967295 1'],
  gcc:['Linux 或 WSL，需安装 G++','g++ -std=c++20 -Wall -Wextra -O2 examples/adder.cpp -o adder\n./adder\n./adder 4294967295 1'],
  clang:['Linux 或 macOS，需安装 Clang++','clang++ -std=c++20 -Wall -Wextra -O2 examples/adder.cpp -o adder\n./adder\n./adder 4294967295 1'],
  cmake:['CMake 3.20+，需可用的 C++ 编译器','cmake -S . -B build -DCMAKE_BUILD_TYPE=Release\ncmake --build build --config Release\nctest --test-dir build -C Release -V']
};
