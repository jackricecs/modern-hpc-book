round_high:
    mov eax, ecx
    bt ecx, 16
    adc eax, 32767
    shr eax, 16
    ret
