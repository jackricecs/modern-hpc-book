#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <cstddef>

extern "C" size_t complete_prefix(const char* p, size_t n);
static char data[16 * 1024 * 1024 + 1];

int main(int argc, char** argv) {
    if (argc != 3) return 2;
    HANDLE in = CreateFileA(argv[1], GENERIC_READ, FILE_SHARE_READ,
                            nullptr, OPEN_EXISTING, 0, nullptr);
    if (in == INVALID_HANDLE_VALUE) return 3;
    DWORD n = 0;
    BOOL ok = ReadFile(in, data, sizeof data, &n, nullptr);
    CloseHandle(in);
    if (!ok || n == sizeof data) return 4;
    DWORD keep = DWORD(complete_prefix(data, n));
    HANDLE out = CreateFileA(argv[2], GENERIC_WRITE, 0,
                             nullptr, CREATE_NEW, 0, nullptr);
    if (out == INVALID_HANDLE_VALUE) return 5;
    DWORD written = 0;
    ok = WriteFile(out, data, keep, &written, nullptr);
    BOOL closed = CloseHandle(out);
    return ok && written == keep && closed ? 0 : 6;
}
