#include <cstdint>
#include <cstdio>
#include <span>
#include <vector>

using U = std::uint32_t;
using Byte = std::uint8_t;
using Bytes = std::vector<Byte>;

extern "C" U bucket(U id) {
    return id / 10u;
}

void put(Bytes& out, U x) {
    while (x >= 128) {
        out.push_back(Byte((x & 127) | 128));
        x >>= 7;
    }
    out.push_back(Byte(x));
}

bool get(std::span<const Byte>& input, U& out) {
    U x = 0;
    for (unsigned i = 0; i < 5 && i < input.size(); ++i) {
        U b = input[i];
        if (i == 4 && b > 15) return false;
        x |= (b & 127) << (7 * i);
        if (b < 128) {
            if (i && !b) return false;
            input = input.subspan(i + 1);
            out = x;
            return true;
        }
    }
    return false;
}

int main() {
    constexpr U ids[] = {1000000, 1000001, 1000151, 1000151};
    Bytes data;
    U prev = 0;
    for (U id : ids) {
        if (id < prev) return 1;
        put(data, id - prev);
        prev = id;
    }
    for (Byte b : data) std::printf("%02X ", unsigned(b));
    std::printf("(%zu bytes)\n", data.size());
    std::span<const Byte> rest(data);
    prev = 0;
    for (U expected : ids) {
        U delta;
        if (!get(rest, delta) || delta > UINT32_MAX - prev) return 2;
        prev += delta;
        if (prev != expected) return 3;
        std::printf("id=%u bucket=%u\n", unsigned(prev), unsigned(bucket(prev)));
    }
    if (!rest.empty()) return 4;
    for (const Bytes& bad : {Bytes{0x80}, Bytes{0x80,0}, Bytes{255,255,255,255,16}}) {
        std::span<const Byte> s(bad);
        U x = 7;
        if (get(s, x) || s.size() != bad.size() || x != 7) return 5;
    }
    for (U x : {0u, 127u, 128u, 16383u, 16384u, 0xffffffffu}) {
        data.clear();
        put(data, x);
        std::span<const Byte> s(data);
        U y;
        if (!get(s, y) || y != x || !s.empty()) return 6;
    }
    std::puts("PASS");
}
