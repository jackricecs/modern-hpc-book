#include <cstddef>
#include <cstdint>
#include <cstring>

extern "C" void swap_rb(uint8_t* row, size_t i);
extern "C" int sample16(const int16_t* pcm, size_t i);

int main() {
    uint8_t row[] = {1, 2, 3, 4, 20, 60, 230, 255, 0, 0};
    const uint8_t expected[] = {3, 2, 1, 4, 230, 60, 20, 255, 0, 0};
    for (size_t i = 0; i < 2; ++i) swap_rb(row, i);
    if (std::memcmp(row, expected, sizeof row)) return 1;
    const int16_t pcm[] = {0, -128, -32768, 32767};
    for (size_t i = 0; i < 4; ++i)
        if (sample16(pcm, i) != pcm[i]) return 2;
    return 0;
}
