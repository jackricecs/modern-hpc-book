#include <cstddef>
#include <cstring>

extern "C" size_t find_lf(const char* p, size_t n);

int main() {
    if (find_lf(nullptr, 0) != 0) return 1;
    char block[256];
    for (size_t k = 0; k < sizeof block; ++k) block[k] = char(k);
    for (size_t start = 0; start < sizeof block; ++start) {
        const char* p = block + start;
        for (size_t n = 0; n <= sizeof block - start; ++n) {
            auto hit = static_cast<const char*>(std::memchr(p, 10, n));
            size_t expected = hit ? size_t(hit - p) : n;
            if (find_lf(p, n) != expected) return 2;
        }
    }
    const char log[] = "A\0B\r\nC\n";
    return find_lf(log, sizeof log - 1) == 4 ? 0 : 3;
}
