best:
    mov eax, edx
    cmp ecx, edx
    cmovg eax, ecx
    ret
