#include <cstdio>

extern "C" unsigned score_step(unsigned, const unsigned*, unsigned);

enum class Op { add, mul, lw, other };
struct Fields {
    Op op;
    unsigned rd, rs1, rs2;
    int offset;
};

Fields decode(unsigned w) {
    const unsigned opcode = w & 127u, f3 = (w >> 12) & 7u, f7 = w >> 25;
    const unsigned rd = (w >> 7) & 31u, a = (w >> 15) & 31u, b = (w >> 20) & 31u;
    if (opcode == 0x33 && f3 == 0 && f7 <= 1)
        return {f7 == 0 ? Op::add : Op::mul, rd, a, b, 0};
    if (opcode == 0x03 && f3 == 2) {
        const int imm = static_cast<int>(w >> 20);
        return {Op::lw, rd, a, 0, imm < 2048 ? imm : imm - 4096};
    }
    return {Op::other, 0, 0, 0, 0};
}

int main() {
    for (unsigned i = 0; i < 32768; ++i) {
        const unsigned d = i / 1024, a = i / 32 % 32, b = i % 32;
        const unsigned word = (b << 20) | (a << 15) | (d << 7) | 0x33u;
        const auto t = decode(word);
        if (t.op != Op::add || t.rd != d || t.rs1 != a || t.rs2 != b) return 1;
        if (decode(word | (1u << 25)).op != Op::mul) return 1;
        if (decode(word | (1u << 30)).op != Op::other) return 1;
    }
    for (int i = -2048; i <= 2047; ++i) {
        const auto t = decode((static_cast<unsigned>(i) << 20) | 0x5a283u);
        if (t.op != Op::lw || t.rd != 5 || t.rs1 != 11 || t.offset != i) return 1;
    }
    const unsigned x[] = {10, 7, 1};
    const unsigned score = score_step(127, x, 1);
    if (score != 128 || score_step(~0u, x, 1) != 0) return 1;
    const auto l = decode(0x0085a283), m = decode(0x02c282b3), a = decode(0x00550533);
    std::printf("lw x%u,%d(x%u)\n", l.rd, l.offset, l.rs1);
    std::printf("mul x%u,x%u,x%u\n", m.rd, m.rs1, m.rs2);
    std::printf("add x%u,x%u,x%u\n", a.rd, a.rs1, a.rs2);
    std::printf("PASS score=%u  wrap=0\n", score);
}
