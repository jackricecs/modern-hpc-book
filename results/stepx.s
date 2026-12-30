score_step:
    imul r8d, dword ptr [rdx + 8]
    lea eax, [r8 + rcx]
    ret
